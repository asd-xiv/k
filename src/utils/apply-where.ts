import { isPlainObject } from "@asd14/m"
import type { Knex } from "knex"

import { formatShape } from "./format-shape.ts"
import { readModel } from "#self/context.ts"
import type { Context, RuntimeRelation } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"

const OPERATORS = { gt: ">", gte: ">=", lt: "<", lte: "<=" } as const

const isOperator = (input: string): input is keyof typeof OPERATORS =>
  Object.hasOwn(OPERATORS, input)

const isValue = (input: unknown): input is Knex.Value =>
  input === null ||
  typeof input === "string" ||
  typeof input === "number" ||
  typeof input === "boolean" ||
  typeof input === "bigint" ||
  input instanceof Date ||
  input instanceof Uint8Array

const toValue = (column: string, input: unknown): Knex.Value => {
  if (input === undefined) {
    throw new KValidationError(
      `@asd14/k/where: '${column}' is undefined. Remove the key, or pass null to match NULL`
    )
  }

  if (!isValue(input)) {
    throw new KValidationError(
      `@asd14/k/where: '${column}' must be a string, number, boolean, bigint, Date, Buffer, null or an array of them, got '${typeof input}'`
    )
  }

  return input
}

const toValues = (column: string, input: unknown[]): Knex.Value[] =>
  input.map(item => toValue(column, item))

const applyNot = (
  query: Knex.QueryBuilder,
  column: string,
  input: unknown
): Knex.QueryBuilder => {
  if (input === null) return query.whereNotNull(column)
  if (Array.isArray(input))
    return query.whereNotIn(column, toValues(column, input))

  return query.where(column, "<>", toValue(column, input))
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
  input: unknown
): Knex.QueryBuilder => {
  if (input === null) return query.whereNull(column)
  if (Array.isArray(input))
    return query.whereIn(column, toValues(column, input))
  if (!isPlainObject(input)) return query.where(column, toValue(column, input))

  for (const [operator, operand] of Object.entries(input)) {
    if (operator === "not") {
      applyNot(query, column, operand)
    } else if (isOperator(operator)) {
      query.where(column, OPERATORS[operator], toValue(column, operand))
    } else {
      throw new KValidationError(
        `@asd14/k/where: unknown operator '${operator}' on '${column}'. Use gt, gte, lt, lte or not`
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
  table: string,
  key: string,
  relation: RuntimeRelation,
  input: unknown
): { isNone: boolean; filter: object } => {
  if (!relation.isMany) {
    if (input === null) return { isNone: true, filter: {} }
    if (isPlainObject(input)) return { isNone: false, filter: input }

    throw new KValidationError(
      `@asd14/k/where: relation '${table}.${key}' must be an object or null, got ${formatShape(input)}`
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
    `@asd14/k/where: relation '${table}.${key}' must be { some: where } or { none: where }, got ${formatShape(input)}`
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
  // The name the query gives `table`, and the prefix of the aliases of its
  // relations, so each level of a nested filter has aliases of its own
  {
    qualifier = table,
    prefix = "k_",
  }: { qualifier?: string; prefix?: string } = {}
): Knex.QueryBuilder => {
  const { relations } = readModel(context, table)

  for (const [key, input] of Object.entries(where)) {
    const relation = relations[key]

    if (relation === undefined) {
      applyColumnWhere(query, `${qualifier}.${key}`, input)
      continue
    }

    const { isNone, filter } = toRelationFilter(table, key, relation, input)
    const related = `${prefix}${key}`
    const subquery = applyWhere(
      context,
      buildExists(context.db, relation, { related, qualifier }),
      relation.table,
      filter,
      { qualifier: related, prefix: `${related}_` }
    )

    if (isNone) {
      query.whereNotExists(subquery)
    } else {
      query.whereExists(subquery)
    }
  }

  return query
}

export { applyColumnWhere, applyWhere }
