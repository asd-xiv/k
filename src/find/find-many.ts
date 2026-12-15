import { distinct, groupBy, keys, map, pick, unite } from "@asd14/m"

import type { PlainObject } from "@asd14/m/types"
import type { Knex } from "knex"
import { applyWhere, applyWhereExists } from "../_utils/build-query.js"
import type { RuntimeModel, RuntimeRelation } from "../_utils/build-query.js"
import type { KConfig } from "../build-k.js"
import { KValidationError } from "../k-error.js"
import type {
  Model,
  ModelDBShape,
  ModelHasOne,
  ModelHasMany,
  FindResult,
  WhereClause,
} from "../types.js"
import { checkQueryInclude, includeFields } from "./find.types.js"
import type { IncludeValue } from "./find.types.js"

// ─── Options ─────────────────────────────────────────────────────────

type FindManyOptions<
  T extends Record<string, unknown>,
  F extends keyof T & string,
  I,
> = {
  fields: F[]
  where?: WhereClause<NoInfer<T>>
  orderBy?: [keyof T & string, "asc" | "desc"]
  includes?: I
  limit?: number
  offset?: number
  trx?: Knex.Transaction
}

// ─── Include query builder ───────────────────────────────────────────

/**
 * Forward optional where/orderBy from a QueryInclude onto an existing query.
 */
const applyIncludeOptions = (
  query: Knex.QueryBuilder,
  include: IncludeValue,
  table: string
): Knex.QueryBuilder => {
  if (!checkQueryInclude(include)) return query
  const withWhere = include.where
    ? applyWhere(query, include.where, table)
    : query
  return include.orderBy
    ? withWhere.orderBy(`${table}.${include.orderBy[0]}`, include.orderBy[1])
    : withWhere
}

/**
 * Build the include query for a relation.
 * Handles direct FK (1:N / N:1) and M:N (via junction table) in one place.
 * Attaches `__link_key` so results can be stitched back to main rows.
 */
const buildIncludeQuery = (
  conn: Knex,
  relation: RuntimeRelation,
  sourceIds: string[],
  include: IncludeValue
): Knex.QueryBuilder => {
  const { table: relatedTable, via: junctionTable, path } = relation
  const prefixedFields = map(
    (f: string) => `${relatedTable}.${f}`,
    includeFields(include) as string[]
  )

  let query: Knex.QueryBuilder
  if (junctionTable) {
    const [, junctionSourceKey, junctionTargetKey, targetKey] = path as [
      string,
      string,
      string,
      string,
    ]
    query = conn(relatedTable)
      .select([
        ...prefixedFields,
        `${junctionTable}.${junctionSourceKey} as __link_key`,
      ])
      .join(
        junctionTable,
        `${junctionTable}.${junctionTargetKey}`,
        `${relatedTable}.${targetKey}`
      )
      .whereIn(`${junctionTable}.${junctionSourceKey}`, sourceIds)
  } else {
    const [, targetKey] = path as [string, string]
    query = conn(relatedTable)
      .select([...prefixedFields, `${relatedTable}.${targetKey} as __link_key`])
      .whereIn(`${relatedTable}.${targetKey}`, sourceIds)
  }

  return applyIncludeOptions(query, include, relatedTable)
}

// ─── findMany ────────────────────────────────────────────────────────

/**
 * Find multiple records matching optional criteria.
 *
 * Includes run as **separate parallel queries** inside one transaction,
 * then get stitched in JS. No joins, no cartesian surprises.
 *
 * @returns Array of matching records (empty array if none found)
 */
const findMany =
  ({ db }: KConfig) =>
  async <
    M extends Model<any, any, any>,
    T extends ModelDBShape<M> = ModelDBShape<M>,
    HO extends Record<string, PlainObject> = ModelHasOne<M>,
    HM extends Record<string, PlainObject | [PlainObject, PlainObject]> =
      ModelHasMany<M>,
    F extends keyof T & string = keyof T & string,
    // `const` forces literal field name inference inside includes arrays

    const I extends Record<string, IncludeValue> = never,
  >(
    model: M,
    {
      fields,
      where,
      orderBy,
      includes,
      limit = 20,
      offset = 0,
      trx,
    }: FindManyOptions<T, F, I>
  ): Promise<FindResult<T, HO, HM, F, I>[]> => {
    // Cast to RuntimeModel for string-keyed lookups — Model<T, HO, HM> uses
    // mapped types that don't allow plain string indexing at runtime.
    const rm = model as RuntimeModel

    const includeEntries: [string, IncludeValue][] = includes
      ? Object.entries(includes)
      : []

    // Validated relation lookup — throws early if an alias isn't registered.
    const getRelation = (alias: string): RuntimeRelation => {
      const relation = rm.hasOne?.[alias] ?? rm.hasMany?.[alias]
      if (!relation)
        throw new KValidationError(
          `@asd14/k/findMany: include '${alias}' not found in model hasOne/hasMany for '${model.table}'`
        )
      return relation
    }

    // -- 1. Gather linking keys the includes need (may extend the SELECT)
    const linkingKeys = map(
      ([alias]: [string, IncludeValue]) => getRelation(alias).path[0],
      includeEntries
    )
    const selectFields = unite(fields, linkingKeys)

    const conn = trx ?? db

    // -- 2. Build main query
    let mainQuery: Knex.QueryBuilder = conn(model.table).select(
      map((f: string) => `${model.table}.${f}`, selectFields)
    )

    if (where) {
      mainQuery = applyWhere(mainQuery, where, model.table)
      mainQuery = applyWhereExists(mainQuery, conn, where, rm)
    }

    if (orderBy)
      mainQuery = mainQuery.orderBy(`${model.table}.${orderBy[0]}`, orderBy[1])

    mainQuery = mainQuery.limit(limit).offset(offset)

    // -- 3. No includes → run and return
    if (includeEntries.length === 0) {
      return (await mainQuery) as unknown as T[]
    }

    // -- 4. Run main query, then include queries in parallel
    const mainRows = (await mainQuery) as Record<string, unknown>[]

    if (mainRows.length === 0) return []

    const includeResults = await Promise.all(
      includeEntries.map(([alias, includeValue]) => {
        const relation = getRelation(alias)
        const sourceIds = distinct(
          map(
            (r: Record<string, unknown>) => String(r[relation.path[0]]),
            mainRows
          )
        )
        return buildIncludeQuery(conn, relation, sourceIds, includeValue)
      })
    )

    // -- 5. Stitch includes into main rows
    includeEntries.forEach(([alias, includeValue], i) => {
      const relation = getRelation(alias)
      const relatedFields = includeFields(includeValue) as string[]
      const isToOne = alias in (rm.hasOne ?? {})

      const rawGrouped = groupBy(
        (r: Record<string, unknown>) => String(r["__link_key"]),
        includeResults[i] as Record<string, unknown>[]
      )
      const grouped = Object.fromEntries(
        Object.entries(rawGrouped).map(([k, rows]) => [
          k,
          map((r: Record<string, unknown>) => pick(relatedFields, r), rows),
        ])
      )

      mainRows.forEach(row => {
        const matches = grouped[String(row[relation.path[0]])] ?? []
        row[alias] = isToOne ? matches[0] : matches
      })
    })

    // -- 6. Strip any linking keys that weren't in the original fields request
    const allowedKeys = unite(fields, keys(includes!))
    return map(
      (row: Record<string, unknown>) => pick(allowedKeys, row),
      mainRows
    ) as unknown as T[]
  }

export { findMany }
export type { FindManyOptions }
