import type { Knex } from "knex"

import type { KConfig } from "../build-k.ts"
import type { Model, WhereClause } from "../types.ts"
import { applyWhere, applyWhereExists } from "#utils/build-query.ts"
import type { RuntimeModel } from "#utils/build-query.ts"

type ExistsOptions<T> = {
  where: WhereClause<NoInfer<T>>
  trx?: Knex.Transaction
}

/**
 * Check if at least one record exists matching the criteria.
 *
 * @example
 * ```ts
 * const hasAdmin = await k.exists(usersModel, {
 *   where: { role: "admin" },
 * })
 * ```
 */
const exists =
  ({ db }: KConfig) =>
  async <T extends Record<string, unknown>>(
    model: Model<T>,
    { where, trx }: ExistsOptions<T>
  ): Promise<boolean> => {
    const conn = trx ?? db
    const rm = model as RuntimeModel

    let query: Knex.QueryBuilder = conn(model.table)

    query = applyWhere(query, where, model.table)
    query = applyWhereExists(query, conn, where, rm)

    const result = (await query.count("* as count").first()) as Record<
      string,
      unknown
    >

    return Number(result["count"]) > 0
  }

export { exists }
export type { ExistsOptions }
