import { unite } from "@asd14/m/array"
import { read } from "@asd14/m/object"
import { isPlainObject } from "@asd14/m/type-guard"
import type { Knex } from "knex"

import { getPage } from "./get-page.ts"
import { toSorts } from "./to-sorts.ts"
import { getModel } from "#self/context.ts"
import type { ColumnFn, Context, RuntimeRelation } from "#self/context.ts"
import type { Sort } from "#self/dialects/index.ts"
import { KValidationError } from "#self/k-error.ts"
import { applyWhere } from "#self/utils/apply-where.ts"
import { formatShape } from "#self/utils/format-shape.ts"
import { getFields } from "#self/utils/get-fields.ts"
import type { KQueryContext } from "#self/utils/label-query.ts"

/** The column that holds the parent key of each related row */
// One word, so a knex config that renames the columns to camelCase does not
// rename it
const LINK = "klink"

/** The options of a read, as k handles them at runtime */
type ReadOptions = Readonly<{
  fields: readonly string[]
  where?: object
  orderBy?: object
  limit?: number
  offset?: number
  include?: object
}>

/** What a read keeps of each row: its fields, read through the transforms, and its includes */
type ReadLevel = Readonly<{
  fields: readonly string[]
  readers: Readonly<Record<string, ColumnFn>>
  includes: readonly IncludePlan[]
}>

/** A read of a table, checked and built, but not run */
type ReadPlan = ReadLevel &
  Readonly<{
    query: Knex.QueryBuilder
    call: KQueryContext
  }>

/** A read of a relation, checked and built, waiting for its parent rows */
type IncludePlan = ReadLevel &
  Readonly<{
    alias: string
    isMany: boolean
    /** The column of the parent row the relation starts at */
    sourceKey: string
    /**
     * Build the query of the rows related to the values, the `sourceKey` of the
     * parent rows. Each row contains, in `klink`, the value it relates to
     */
    toQuery: (values: readonly Knex.Value[]) => Knex.QueryBuilder
    /** The call, with the path of the include, eg. `comments.author` */
    call: KQueryContext
  }>

/**
 * Get the options of a read, of a table or of an include, eg. `todos` or
 * `todos.comments`
 *
 * @throws {KValidationError} On options, a `where`, an `orderBy` or an `include`
 *   that is not an object, or on fields that are not an array of column names,
 *   or lack the primary key
 */
const getReadOptions = (
  options: unknown,
  { fn, name, primaryKey }: { fn: string; name: string; primaryKey: string }
): ReadOptions => {
  if (!isPlainObject(options)) {
    throw new KValidationError(
      `@asd14/k/${fn}: the options of '${name}' must be an object, got ${formatShape(options)}`
    )
  }

  // An option without keys, eg. a function, would filter, sort or include by
  // nothing
  for (const key of ["where", "orderBy", "include"]) {
    const option = options[key]

    if (option !== undefined && !isPlainObject(option)) {
      throw new KValidationError(
        `@asd14/k/${fn}: the ${key} of '${name}' must be an object, got ${formatShape(option)}`
      )
    }
  }

  return {
    ...options,
    fields: getFields(options["fields"], { fn, name, primaryKey }),
  }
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
  const { relations } = getModel(context, table)
  const relation = read(alias, relations)

  if (relation === undefined) {
    const names = Object.keys(relations)

    throw new KValidationError(
      `@asd14/k/${fn}: '${table}' has no relation '${alias}'. ${names.length === 0 ? "It has none" : `Its relations: ${names.join(", ")}`}`
    )
  }

  return relation
}

/** A read's query without its page, and the sorts that wait for it */
type BaseQuery = Readonly<{
  query: Knex.QueryBuilder
  sorts: Sort[]
}>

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

  if (where !== undefined) {
    applyWhere(context, query, table, where, { fn, name })
  }

  query.select(unite(fields, linkKeys).map(column => `${table}.${column}`))

  return { query, sorts }
}

/**
 * Plan the read of each include of a table's rows, at any depth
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
    const { primaryKey, readers } = getModel(context, relation.table)
    const readOptions = getReadOptions(options, {
      fn: call.fn,
      name,
      primaryKey,
    })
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
      isPaged
        ? limitPerParent(context.db, query, {
            groupBy: linkColumn,
            values,
            orderBy: sorts,
            limit: page.limit,
            offset: page.offset,
          })
        : query.clone().whereIn(linkColumn, values).orderBy(sorts)

    return {
      fields: readOptions.fields,
      readers,
      includes,
      alias,
      isMany: relation.isMany,
      sourceKey: relation.sourceKey,
      toQuery,
      call: includeCall,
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
 *   fields: ["id", "title"],
 *   limit: 10,
 *   include: { comments: { fields: ["id", "body"], limit: 3 } },
 * }, { fn: "findMany" })
 * // => { call: { fn: "findMany", table: "todos" }, fields: ["id", "title"], readers: {}, query, includes: [{ alias: "comments", … }] }
 */
const toReadPlan = (
  context: Context,
  table: string,
  options: unknown,
  { fn, label }: Pick<KQueryContext, "fn" | "label">
): ReadPlan => {
  const call = { fn, table, label }
  const { primaryKey, readers } = getModel(context, table)
  const readOptions = getReadOptions(options, { fn, name: table, primaryKey })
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
    readers,
    includes,
    query,
    call,
  }
}

export { LINK, toIncludePlans, toReadPlan }
export type { IncludePlan, ReadLevel, ReadPlan }
