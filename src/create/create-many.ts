import { splitInGroupsOf } from "@asd14/m"
import type { Knex } from "knex"

import type { KConfig } from "../build-k.js"
import { KError } from "../k-error.js"
import type { Model } from "../types.js"

type CreateManyOptions<T extends Record<string, unknown>> = {
  data: Partial<T>[]
  batchSize?: number
  onBatchComplete?: (results: T[]) => void
  onBatchError?: (error: KError, batch: Partial<T>[]) => void
  trx?: Knex.Transaction
}

/**
 * Insert multiple records in batches and return all created entities.
 *
 * @param options.batchSize - Number of records per batch (default: 10)
 * @param options.onBatchComplete - Called after each batch succeeds
 * @param options.onBatchError - Called when a batch fails. The batch is
 *   skipped and processing continues with the next one.
 *
 * @example
 * ```ts
 * const users = await k.createMany(usersModel, {
 *   data: [{ name: "Alice" }, { name: "Bob" }],
 *   batchSize: 5,
 *   onBatchComplete: (results) => console.log(`Created ${results.length}`),
 * })
 * ```
 */
const create =
  ({ db, defaultBatchSize = 10 }: KConfig) =>
  async <T extends Record<string, unknown>>(
    model: Model<T>,
    {
      data,
      batchSize = defaultBatchSize,
      onBatchComplete,
      onBatchError,
      trx,
    }: CreateManyOptions<T>
  ): Promise<T[]> => {
    const conn = trx ?? db
    const batches = splitInGroupsOf(batchSize, data)
    const results: T[] = []

    for (const [batchIndex, batch] of batches.entries()) {
      try {
        const created = await conn<Record<string, unknown>>(model.table)
          .insert(batch)
          .returning("*")

        const typed = created as T[]

        results.push(...typed)
        onBatchComplete?.(typed)
      } catch (error) {
        const kError = new KError(
          `@asd14/k/createMany: batch ${String(batchIndex + 1)} failed for '${model.table}'`,
          { cause: error }
        )

        if (onBatchError) {
          onBatchError(kError, batch)
        } else {
          throw kError
        }
      }
    }

    return results
  }

export { create as createMany }
export type { CreateManyOptions }
