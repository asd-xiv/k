import { isPlainObject, unite } from "@asd14/m"
import type { Knex } from "knex"

import { getPage } from "./get-page.ts"
import { toSorts } from "./to-sorts.ts"
import { readModel } from "#self/context.ts"
import type { ColumnFn, Context, RuntimeRelation } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"
import { applyWhere } from "#self/utils/apply-where.ts"
import { formatShape } from "#self/utils/format-shape.ts"
import { getFields } from "#self/utils/get-fields.ts"
import { labelQuery } from "#self/utils/label-query.ts"
import type { KQueryContext } from "#self/utils/label-query.ts"
import type { Sort } from "#self/utils/to-rank.ts"

/** The column that holds the parent key of each related row */
const LINK = "k_link"

/** The options of a read, as k handles them at runtime */
type ReadOptions = {
  readonly fields: readonly string[]
  readonly where?: object
  readonly orderBy?: object
  readonly limit?: number
  readonly offset?: number
  readonly include?: object
}

/** What a read keeps of each row: its fields, read through the transforms, and its includes */
type ReadLevel = {
  readonly fields: readonly string[]
  readonly readers: Readonly<Record<string, ColumnFn>>
  readonly includes: readonly IncludePlan[]
}

/** A read of a table, checked and built, but not run */
type ReadPlan = ReadLevel & {
  readonly query: Knex.QueryBuilder
  /** The k function the caller called, for an error message */
  readonly fn: string
}

/** A read of a relation, checked and built, waiting for its parent rows */
type IncludePlan = ReadLevel & {
  readonly alias: string
  readonly isMany: boolean
  /** The column of the parent row the relation starts at */
  readonly sourceKey: string
  /**
   * Build the query of the rows related to the values, the `sourceKey` of the
   * parent rows. Each row holds the value it relates to in `k_link`
   */
  readonly toQuery: (values: readonly Knex.Value[]) => Knex.QueryBuilder
}

/**
 * Get the options of a read, of a table or of an include, eg. `todos` or
 * `todos.comments`
 *
 * @throws {KValidationError} On options that are not an object, or on fields
 *   other than an array of at least one column name
 */
const getReadOptions = (
  options: unknown,
  { fn, name }: { fn: string; name: string }
): ReadOptions => {
  if (!isPlainObject(options)) {
    throw new KValidationError(
      `@asd14/k/${fn}: the options of '${name}' must be an object, got ${formatShape(options)}`
    )
  }

  return { ...options, fields: getFields(options["fields"], { fn, name }) }
}

/**
 * Get a relation of a table's model
 *
 * @throws {KValidationError} On a relation the model lacks
 */
const getRelation = (
  context: Context,
  table: string,
  alias: string,
  { fn }: { fn: string }
): RuntimeRelation => {
  const { relations } = readModel(context, table)
  const relation = relations[alias]

  if (relation === undefined) {
    const names = Object.keys(relations)

    throw new KValidationError(
      `@asd14/k/${fn}: '${table}' has no relation '${alias}'. ${names.length === 0 ? "It has none" : `Its relations: ${names.join(", ")}`}`
    )
  }

  return relation
}

/** A read's query without its page, and the sorts that wait for it */
type BaseQuery = {
  readonly query: Knex.QueryBuilder
  readonly sorts: Sort[]
}

/**
 * Check a read's `orderBy` and `where`, then build its query without a page.
 * The query selects the fields, and the columns its includes link by
 */
const toBaseQuery = (
  context: Context,
  table: string,
  { fields, where, orderBy }: ReadOptions,
  linkKeys: readonly string[],
  // The k function the caller called, and the read's name, eg.
  // `todos.comments`, for an error message
  { fn, name }: { fn: string; name: string }
): BaseQuery => {
  const query = context.db(table)
  const sorts = toSorts(table, orderBy, { fn, name })

  if (where) applyWhere(context, query, table, where, { fn, name })

  query.select(unite(fields, linkKeys).map(column => `${table}.${column}`))

  return { query, sorts }
}

/**
 * Plan the read of each include of a table's rows, at any depth. k puts the
 * call in the `queryContext.k` of each query, with the path of its include,
 * eg. `comments.author`
 *
 * @throws {KValidationError} On a relation the model lacks, or on wrong
 *   options of an include, at any depth
 */
const toIncludePlans = (
  context: Context,
  table: string,
  include: object = {},
  call: KQueryContext
): IncludePlan[] =>
  Object.entries(include).map(([alias, options]) => {
    const includeCall = {
      ...call,
      include: call.include === undefined ? alias : `${call.include}.${alias}`,
    }
    const relation = getRelation(context, table, alias, call)
    const name = `${table}.${alias}`
    const readOptions = getReadOptions(options, { fn: call.fn, name })
    // A `one` relation has no page, so it reads every related row. A `many`
    // relation's page applies to the related rows of each value
    const page = relation.isMany
      ? getPage(readOptions, { fn: call.fn, name })
      : { limit: Infinity, offset: 0 }
    const includes = toIncludePlans(
      context,
      relation.table,
      readOptions.include,
      includeCall
    )
    const { query, sorts } = toBaseQuery(
      context,
      relation.table,
      readOptions,
      includes.map(({ sourceKey }) => sourceKey),
      { fn: call.fn, name }
    )
    const { junction } = relation
    const linkColumn = junction
      ? `${junction.table}.${junction.sourceKey}`
      : `${relation.table}.${relation.targetKey}`

    query.select(`${linkColumn} as ${LINK}`)

    if (junction) {
      query.join(
        junction.table,
        `${junction.table}.${junction.targetKey}`,
        `${relation.table}.${relation.targetKey}`
      )
    }

    const isPaged = page.limit !== Infinity || page.offset > 0
    const limitPerParent = context.dialect.pickLimitFn({
      hasWhere: Object.keys(readOptions.where ?? {}).length !== 0,
      hasJunction: junction !== undefined,
    })
    const toQuery = (values: readonly Knex.Value[]): Knex.QueryBuilder =>
      labelQuery(
        isPaged
          ? limitPerParent(context.db, query, {
              groupBy: linkColumn,
              values,
              orderBy: sorts,
              limit: page.limit,
              offset: page.offset,
            })
          : query.clone().whereIn(linkColumn, values).orderBy(sorts),
        includeCall
      )

    return {
      fields: readOptions.fields,
      readers: readModel(context, relation.table).readers,
      includes,
      alias,
      isMany: relation.isMany,
      sourceKey: relation.sourceKey,
      toQuery,
    }
  })

/**
 * Check a read's options at every depth, and build the query of each level,
 * before any query runs. A wrong option throws even when no row would match
 *
 * @throws {KValidationError} On wrong options, at any depth
 *
 * @example
 * const plan = toReadPlan(context, "todos", {
 *   fields: ["title"],
 *   limit: 10,
 *   include: { comments: { fields: ["body"], limit: 3 } },
 * }, { fn: "findMany" })
 * // => { fn: "findMany", fields: ["title"], readers: {}, query, includes: [{ alias: "comments", … }] }
 */
const toReadPlan = (
  context: Context,
  table: string,
  options: unknown,
  { fn, label }: Pick<KQueryContext, "fn" | "label">
): ReadPlan => {
  const call = { fn, table, label }
  const readOptions = getReadOptions(options, { fn, name: table })
  const { limit, offset } = getPage(readOptions, { fn, name: table })
  const includes = toIncludePlans(context, table, readOptions.include, call)
  const { query, sorts } = toBaseQuery(
    context,
    table,
    readOptions,
    includes.map(({ sourceKey }) => sourceKey),
    { fn, name: table }
  )

  query.orderBy(sorts)
  if (limit !== Infinity) query.limit(limit)
  if (offset > 0) query.offset(offset)

  return {
    fields: readOptions.fields,
    readers: readModel(context, table).readers,
    includes,
    query: labelQuery(query, call),
    fn,
  }
}

export { LINK, toIncludePlans, toReadPlan }
export type { IncludePlan, ReadLevel, ReadPlan }
