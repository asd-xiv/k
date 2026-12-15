import type { Knex } from "knex"

import { applyWhere, applyWhereExists } from "../_utils/build-query.js"
import type { RuntimeModel } from "../_utils/build-query.js"
import type { KConfig } from "../build-k.js"
import type { Model, WhereClause } from "../types.js"

type CountOptions<T> = {
  where?: WhereClause<NoInfer<T>>
  trx?: Knex.Transaction
}

/**
 * Count records matching optional criteria.
 *
 * @example
 * ```ts
 * const total = await k.count(usersModel, {
 *   where: { role: "admin" },
 * })
 * // => 42
 * ```
 */
const count =
  ({ db }: KConfig) =>
  async <T extends Record<string, unknown>>(
    model: Model<T>,
    { where, trx }: CountOptions<T> = {}
  ): Promise<number> => {
    const conn = trx ?? db
    const rm = model as RuntimeModel

    let query: Knex.QueryBuilder = conn(model.table)

    if (where) {
      query = applyWhere(query, where, model.table)
      query = applyWhereExists(query, conn, where, rm)
    }

    const result = (await query.count("* as count").first()) as Record<
      string,
      unknown
    >

    return Number(result["count"])
  }

export { count }
export type { CountOptions }
