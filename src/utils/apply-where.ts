import { isPlainObject } from "@asd14/m"
import type { Knex } from "knex"

import { formatShape } from "./format-shape.ts"
import { isValue } from "./is-value.ts"
import { readModel } from "#self/context.ts"
import type { Context, RuntimeRelation } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"

const OPERATORS = { gt: ">", gte: ">=", lt: "<", lte: "<=" } as const

const isOperator = (input: string): input is keyof typeof OPERATORS =>
  Object.hasOwn(OPERATORS, input)

/** Where a key sits, for an error message */
type WherePlace = {
  /** The k function the caller called */
  readonly fn: string
  /** The read the `where` filters, eg. `todos.comments` */
  readonly name: string
  /** The path of the key in the `where`, eg. `comments.some.author_id` */
  readonly key: string
}

const toValue = (place: WherePlace, input: unknown): Knex.Value => {
  if (input === undefined) {
    throw new KValidationError(
      `@asd14/k/${place.fn}: '${place.key}' in the where of '${place.name}' is undefined. Remove the key, or pass null to match NULL`
    )
  }

  if (!isValue(input)) {
    throw new KValidationError(
      `@asd14/k/${place.fn}: '${place.key}' in the where of '${place.name}' must be a string, number, boolean, bigint, Date, Buffer, null or an array of them, got ${formatShape(input)}`
    )
  }

  return input
}

const toValues = (place: WherePlace, input: unknown[]): Knex.Value[] =>
  input.map(item => toValue(place, item))

const applyNot = (
  query: Knex.QueryBuilder,
  column: string,
  input: unknown,
  place: WherePlace
): Knex.QueryBuilder => {
  if (input === null) return query.whereNotNull(column)
  if (Array.isArray(input))
    return query.whereNotIn(column, toValues(place, input))

  return query.where(column, "<>", toValue(place, input))
}

/**
 * Filter a query by one column: `=` on a value, `IN` on an array, `IS NULL` on
 * `null`, or an object of operators, eg. `{ gte: 1, lt: 5 }` or `{ not: null }`
 *
 * @throws {KValidationError} On `undefined`, or on an unknown operator
 */
const applyColumnWhere = (
  query: Knex.QueryBuilder,
  column: string,
  input: unknown,
  place: WherePlace
): Knex.QueryBuilder => {
  if (input === null) return query.whereNull(column)
  if (Array.isArray(input)) return query.whereIn(column, toValues(place, input))
  if (!isPlainObject(input)) return query.where(column, toValue(place, input))

  for (const [operator, operand] of Object.entries(input)) {
    if (operator === "not") {
      applyNot(query, column, operand, place)
    } else if (isOperator(operator)) {
      query.where(column, OPERATORS[operator], toValue(place, operand))
    } else {
      throw new KValidationError(
        `@asd14/k/${place.fn}: an operator of '${place.key}' in the where of '${place.name}' must be gt, gte, lt, lte or not, got '${operator}'`
      )
    }
  }

  return query
}

/**
 * Build the subquery of a relation's rows that link to a row of the outer
 * query. The related table takes the alias `related`, and the junction
 * `${related}_via`
 */
const buildExists = (
  db: Knex,
  relation: RuntimeRelation,
  { related, qualifier }: { related: string; qualifier: string }
): Knex.QueryBuilder => {
  const { junction } = relation
  const query = db(`${relation.table} as ${related}`).select(db.raw("1"))

  if (junction === undefined) {
    return query.whereRaw("?? = ??", [
      `${related}.${relation.targetKey}`,
      `${qualifier}.${relation.sourceKey}`,
    ])
  }

  return query
    .join(
      `${junction.table} as ${related}_via`,
      `${related}_via.${junction.targetKey}`,
      `${related}.${relation.targetKey}`
    )
    .whereRaw("?? = ??", [
      `${related}_via.${junction.sourceKey}`,
      `${qualifier}.${relation.sourceKey}`,
    ])
}

/**
 * Read a relation's filter as the filter of its related rows, and whether a
 * row must have a related row that matches, or none. A `many` relation names
 * it, `{ some: where }` or `{ none: where }`. A `one` relation takes the
 * filter of its related row, or `null` for none
 *
 * @throws {KValidationError} On any other shape
 */
const toRelationFilter = (
  relation: RuntimeRelation,
  input: unknown,
  place: WherePlace
): { isNone: boolean; filter: object } => {
  if (!relation.isMany) {
    if (input === null) return { isNone: true, filter: {} }
    if (isPlainObject(input)) return { isNone: false, filter: input }

    throw new KValidationError(
      `@asd14/k/${place.fn}: '${place.key}' in the where of '${place.name}' must be an object or null, got ${formatShape(input)}`
    )
  }

  const [entry, ...rest] = isPlainObject(input) ? Object.entries(input) : []

  if (entry !== undefined && rest.length === 0) {
    const [quantifier, filter] = entry

    if (
      (quantifier === "some" || quantifier === "none") &&
      isPlainObject(filter)
    ) {
      return { isNone: quantifier === "none", filter }
    }
  }

  throw new KValidationError(
    `@asd14/k/${place.fn}: '${place.key}' in the where of '${place.name}' must be { some: where } or { none: where }, got ${formatShape(input)}`
  )
}

/**
 * Filter a query by a table's columns, and by its relations, to any depth, eg.
 * `{ comments: { some: { author: { name: "Ada" } } } }`, as `WHERE EXISTS`.
 * `{ none: where }`, or `null` on a `one` relation, keeps the rows without a
 * related row that matches, as `WHERE NOT EXISTS`
 *
 * @throws {KValidationError} On a relation filter `toRelationFilter` rejects,
 *   or on a column filter `applyColumnWhere` rejects
 */
const applyWhere = (
  context: Context,
  query: Knex.QueryBuilder,
  table: string,
  where: object,
  {
    fn,
    name,
    qualifier = table,
    prefix = "k_",
    path = "",
  }: Pick<WherePlace, "fn" | "name"> & {
    // The name the query gives `table`
    readonly qualifier?: string
    // The prefix of the aliases of its relations, so each level of a nested
    // filter has aliases of its own
    readonly prefix?: string
    // The keys of the filters above, eg. `comments.some.`
    readonly path?: string
  }
): Knex.QueryBuilder => {
  const { relations } = readModel(context, table)

  for (const [key, input] of Object.entries(where)) {
    const relation = relations[key]
    const place = { fn, name, key: `${path}${key}` }

    if (relation === undefined) {
      applyColumnWhere(query, `${qualifier}.${key}`, input, place)
      continue
    }

    const { isNone, filter } = toRelationFilter(relation, input, place)
    const related = `${prefix}${key}`
    const quantifier = isNone ? "none" : "some"
    const subquery = applyWhere(
      context,
      buildExists(context.db, relation, { related, qualifier }),
      relation.table,
      filter,
      {
        fn,
        name,
        qualifier: related,
        prefix: `${related}_`,
        path: relation.isMany ? `${place.key}.${quantifier}.` : `${place.key}.`,
      }
    )

    if (isNone) {
      query.whereNotExists(subquery)
    } else {
      query.whereExists(subquery)
    }
  }

  return query
}

export { applyWhere }
