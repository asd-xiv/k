import { splitInGroupsOf } from "@asd14/m"
import type { Knex } from "knex"

import { applyWhere } from "../_utils/build-query.js"
import type { KConfig } from "../build-k.js"
import { KError } from "../k-error.js"
import type { Model, WhereClause } from "../types.js"

type DeleteManyOptions<T extends Record<string, unknown>> = {
  where: WhereClause<T>
  batchSize?: number
  onBatchComplete?: (count: number) => void
  onBatchError?: (error: KError, batch: string[]) => void
  trx?: Knex.Transaction
}

/**
 * Delete records matching the where clause. Returns the total number
 * of deleted rows.
 *
 * @param options.batchSize - When 0 (default), deletes all matching records
 *   in a single query. When > 0, fetches matching IDs first, then deletes
 *   in batches of the given size.
 * @param options.onBatchComplete - Called after each batch succeeds with
 *   the number of rows deleted in that batch.
 * @param options.onBatchError - Called when a batch fails. The batch is
 *   skipped and processing continues with the next one.
 *
 * @example
 * ```ts
 * const count = await k.deleteMany(messagesModel, {
 *   where: { conversation_id: convoId },
 * })
 * ```
 */
const deleteMany =
  ({ db }: KConfig) =>
  async <T extends Record<string, unknown>>(
    model: Model<T>,
    {
      where,
      batchSize = 0,
      onBatchComplete,
      onBatchError,
      trx,
    }: DeleteManyOptions<T>
  ): Promise<number> => {
    const conn = trx ?? db

    // Single query — delete all matching at once
    if (batchSize === 0) {
      const query = applyWhere(conn(model.table), where, model.table)

      return query.delete()
    }

    // Batched — find matching IDs first, then delete in chunks
    const idsQuery = applyWhere(
      conn(model.table).select("id"),
      where,
      model.table
    )
    const rows = (await idsQuery) as Array<{ id: string }>
    const ids = rows.map(row => row.id)
    const batches = splitInGroupsOf(batchSize, ids)
    let totalDeleted = 0

    for (const [batchIndex, batch] of batches.entries()) {
      try {
        const count = await conn(model.table).whereIn("id", batch).delete()

        totalDeleted += count
        onBatchComplete?.(count)
      } catch (error) {
        const kError = new KError(
          `@asd14/k/deleteMany: batch ${String(batchIndex + 1)} failed for '${model.table}'`,
          { cause: error }
        )

        if (onBatchError) {
          onBatchError(kError, batch)
        } else {
          throw kError
        }
      }
    }

    return totalDeleted
  }

export { deleteMany }
export type { DeleteManyOptions }
