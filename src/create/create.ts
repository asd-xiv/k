import type { Knex } from "knex"

import type { KConfig } from "../build-k.ts"
import { KError } from "../k-error.ts"
import type { Model } from "../types.ts"

type CreateOptions<T extends Record<string, unknown>> = {
  data: Partial<T>
  trx?: Knex.Transaction
}

/**
 * Insert a single record and return the created entity.
 *
 * @throws {KError} if the insert fails or returns nothing
 *
 * @example
 * ```ts
 * const user = await k.create(usersModel, {
 *   data: { name: "Alice", email: "alice@example.com" },
 * })
 * ```
 */
const create =
  ({ db }: KConfig) =>
  async <T extends Record<string, unknown>>(
    model: Model<T>,
    { data, trx }: CreateOptions<T>
  ): Promise<T> => {
    const conn = trx ?? db
    const results = await conn<Record<string, unknown>>(model.table)
      .insert(data)
      .returning("*")
    const created = results[0]

    if (!created) {
      throw new KError(
        `@asd14/k/create: failed to create record in '${model.table}'`
      )
    }

    return created as unknown as T
  }

export { create }
export type { CreateOptions }
