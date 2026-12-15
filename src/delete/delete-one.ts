import type { Knex } from "knex"

import type { KConfig } from "../build-k.js"
import { KNotFoundError } from "../k-error.js"
import type { Model } from "../types.js"

type DeleteOneOptions = {
  id: string
  trx?: Knex.Transaction
}

/**
 * Delete a single record by ID.
 *
 * @throws {KNotFoundError} if no record matches the ID
 *
 * @example
 * ```ts
 * await k.deleteOne(usersModel, { id: userId })
 * ```
 */
const deleteOne =
  ({ db }: KConfig) =>
  async <T extends Record<string, unknown>>(
    model: Model<T>,
    { id, trx }: DeleteOneOptions
  ): Promise<void> => {
    const conn = trx ?? db
    const count = await conn(model.table).where("id", id).delete()

    if (count === 0) {
      throw new KNotFoundError(
        `@asd14/k/deleteOne: no record in '${model.table}' with id='${id}'`
      )
    }
  }

export { deleteOne }
export type { DeleteOneOptions }
