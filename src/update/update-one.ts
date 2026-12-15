import type { Knex } from "knex"

import type { KConfig } from "../build-k.js"
import { KNotFoundError } from "../k-error.js"
import type { Model } from "../types.js"

type UpdateOneOptions<T extends Record<string, unknown>> = {
  id: string
  data: Partial<T>
  trx?: Knex.Transaction
}

/**
 * Update a single record by ID and return the updated entity.
 *
 * @throws {KNotFoundError} if no record matches the ID
 *
 * @example
 * ```ts
 * const user = await k.updateOne(usersModel, {
 *   id: userId,
 *   data: { name: "Bob" },
 * })
 * ```
 */
const updateOne =
  ({ db }: KConfig) =>
  async <T extends Record<string, unknown>>(
    model: Model<T>,
    { id, data, trx }: UpdateOneOptions<T>
  ): Promise<T> => {
    const conn = trx ?? db
    const updated = await conn<Record<string, unknown>>(model.table)
      .where("id", id)
      .update(data)
      .returning("*")

    if (updated.length === 0) {
      throw new KNotFoundError(
        `@asd14/k/updateOne: no record in '${model.table}' with id='${id}'`
      )
    }

    return updated[0] as T
  }

export { updateOne }
export type { UpdateOneOptions }
