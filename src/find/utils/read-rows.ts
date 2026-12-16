import { isPlainObject, unite } from "@asd14/m"
import type { Knex } from "knex"

import { LINK } from "./attach-related.ts"
import { guardPage } from "./guard-page.ts"
import { toSorts } from "./to-sorts.ts"
import { readModel } from "#self/context.ts"
import type { Context, RuntimeRelation, RuntimeRow } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"
import { applyColumnWhere, applyWhere } from "#self/utils/apply-where.ts"
import { formatShape } from "#self/utils/format-shape.ts"
import { limitPerGroup } from "#self/utils/limit-per-group.ts"
import { queryRows } from "#self/utils/query-rows.ts"
import { transformRow } from "#self/utils/transform-row.ts"

/** The options of a read, as k handles them at runtime */
type ReadOptions = {
  readonly fields: readonly string[]
  readonly where?: object
  readonly orderBy?: object
  readonly limit?: number
  readonly offset?: number
  readonly include?: object
}

/** The relation a read follows, and the values of the rows it starts at */
type Link = { readonly relation: RuntimeRelation; readonly values: unknown[] }

const isReadOptions = (input: unknown): input is ReadOptions =>
  isPlainObject(input) &&
  Array.isArray(input["fields"]) &&
  input["fields"].every(field => typeof field === "string")

/**
 * Get the options of a read of a table, eg. of an include
 *
 * @throws {KValidationError} On options that are not an object with fields
 */
const getReadOptions = (
  table: string,
  options: unknown,
  { fn }: { fn: string }
): ReadOptions => {
  if (!isReadOptions(options)) {
    throw new KValidationError(
      `@asd14/k/${fn}: the options of '${table}' must be an object with fields, got ${formatShape(options)}`
    )
  }

  return options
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

/**
 * Build the query of a read: its fields, the columns its includes link by,
 * its `where`, its `orderBy` and its page. With a link, the query keeps the
 * rows related to the link's values, and each row keeps the value it relates
 * to in `k_link`. A `limit` or an `offset` on a `many` relation then applies
 * to each value
 */
const buildReadQuery = (
  context: Context,
  table: string,
  options: ReadOptions & { readonly limit: number; readonly offset: number },
  { fn, link }: { fn: string; link?: Link }
): Knex.QueryBuilder => {
  const { db } = context
  const { fields, where, limit, offset } = options
  const linkKeys = Object.keys(options.include ?? {}).map(
    alias => getRelation(context, table, alias, { fn }).sourceKey
  )
  const query = db(table).select(
    unite(fields, linkKeys).map(column => `${table}.${column}`)
  )
  const sorts = toSorts(table, options.orderBy)

  if (where) applyWhere(context, query, table, where)

  if (link === undefined) {
    query.orderBy(sorts)
    if (limit !== Infinity) query.limit(limit)
    if (offset > 0) query.offset(offset)

    return query
  }

  const { relation, values } = link
  const { junction } = relation
  const linkColumn = junction
    ? `${junction.table}.${junction.sourceKey}`
    : `${table}.${relation.targetKey}`

  query.select(`${linkColumn} as ${LINK}`)
  applyColumnWhere(query, linkColumn, values)

  if (junction) {
    query.join(
      junction.table,
      `${junction.table}.${junction.targetKey}`,
      `${table}.${relation.targetKey}`
    )
  }

  return relation.isMany && (limit !== Infinity || offset > 0)
    ? limitPerGroup(db, query, {
        groupBy: linkColumn,
        orderBy: sorts,
        limit,
        offset,
      })
    : query.orderBy(sorts)
}

/**
 * Read a table's rows, with its read transforms, and without their includes.
 * Each row has its fields, and the columns its includes link by
 *
 * @throws {KValidationError} On a wrong page, or on an include of a relation
 *   the model lacks
 */
const readRows = async (
  context: Context,
  table: string,
  options: ReadOptions,
  { fn, link }: { fn: string; link?: Link }
): Promise<RuntimeRow[]> => {
  const { limit = Infinity, offset = 0 } = options

  guardPage({ limit, offset }, { fn })

  const { readers } = readModel(context, table)
  const rows = await queryRows(
    buildReadQuery(context, table, { ...options, limit, offset }, { fn, link })
  )

  return rows.map(row => transformRow(readers, row))
}

export { getReadOptions, getRelation, readRows }
export type { ReadOptions }
