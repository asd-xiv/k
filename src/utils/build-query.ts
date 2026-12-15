import { isPlainObject } from "@asd14/m"

import type { Knex } from "knex"
import { KValidationError } from "../k-error.ts"
import type { WhereOperator } from "../types.ts"

// ─── Runtime model types ──────────────────────────────────────────────
//
// The full Model<T, THasOne, THasMany> uses mapped types keyed by literal
// string unions, which TypeScript won't let you index with a plain string
// at runtime. These loose internal types are used for runtime lookups only.

type RuntimeRelation = {
  readonly table: string
  readonly via?: string
  readonly path: readonly [string, ...string[]]
}

type RuntimeModel = {
  readonly table: string
  readonly fields: readonly string[]
  readonly hasOne?: Record<string, RuntimeRelation>
  readonly hasMany?: Record<string, RuntimeRelation>
}

// ─── Where helpers ────────────────────────────────────────────────────

/**
 * Apply flat where clause to a knex query. Handles scalar (=),
 * array (IN), and operator objects ({ gt, gte, lt, lte }).
 * Skips dotted keys — those are handled by applyWhereExists.
 */
const applyWhere = (
  query: Knex.QueryBuilder,
  where: object,
  table: string
): Knex.QueryBuilder =>
  (Object.entries(where) as [string, unknown][])
    .filter(([key]) => !key.includes("."))
    .reduce<Knex.QueryBuilder>((q, [key, value]) => {
      const col = `${table}.${key}`
      if (Array.isArray(value)) return q.whereIn(col, value as string[])
      if (isPlainObject(value)) {
        const { gt, gte, lt, lte } = value as WhereOperator<unknown>
        let acc = q
        if (gt !== undefined) acc = acc.where(col, ">", gt)
        if (gte !== undefined) acc = acc.where(col, ">=", gte)
        if (lt !== undefined) acc = acc.where(col, "<", lt)
        if (lte !== undefined) acc = acc.where(col, "<=", lte)
        return acc
      }
      return q.where(col, value as string)
    }, query)

/**
 * Apply WHERE EXISTS subqueries for dotted keys like "roles.name": "admin".
 * Checks hasOne then hasMany to find the relation, builds a correlated subquery.
 */
const applyWhereExists = (
  query: Knex.QueryBuilder,
  db: Knex,
  where: object,
  model: RuntimeModel
): Knex.QueryBuilder =>
  (Object.entries(where) as [string, unknown][])
    .filter(([key]) => key.includes("."))
    .reduce<Knex.QueryBuilder>((q, [key, value]) => {
      const [relationAlias, field] = key.split(".")
      const relation =
        model.hasOne?.[relationAlias!] ?? model.hasMany?.[relationAlias!]

      if (!relation) {
        throw new KValidationError(
          `@asd14/k/applyWhereExists: cross-table where '${key}' — relation '${relationAlias}' not found in model hasOne/hasMany for '${model.table}'`
        )
      }

      const { table: relatedTable, via, path } = relation

      if (via) {
        const [sourceKey, junctionSourceKey, junctionTargetKey, targetKey] =
          path as [string, string, string, string]
        return q.whereExists(
          db(via)
            .join(
              relatedTable,
              `${via}.${junctionTargetKey}`,
              `${relatedTable}.${targetKey}`
            )
            .whereRaw(
              `${via}.${junctionSourceKey} = ${model.table}.${sourceKey}`
            )
            .where(`${relatedTable}.${field}`, value as string)
            .select(db.raw("1"))
        )
      }

      const [sourceKey, targetKey] = path as [string, string]
      const subAlias = `${relatedTable}__sub`
      return q.whereExists(
        db(`${relatedTable} as ${subAlias}`)
          .whereRaw(`${subAlias}.${targetKey} = ${model.table}.${sourceKey}`)
          .where(`${subAlias}.${field}`, value as string)
          .select(db.raw("1"))
      )
    }, query)

export { applyWhere, applyWhereExists }
export type { RuntimeModel, RuntimeRelation }
