import { splitInGroupsOf } from "@asd14/m"
import type { Knex } from "knex"

import { applyWhere } from "../_utils/build-query.js"
import type { KConfig } from "../build-k.js"
import { KError } from "../k-error.js"
import type { Model, WhereClause } from "../types.js"

type UpdateManyOptions<T extends Record<string, unknown>> = {
  where: WhereClause<T>
  data: Partial<T>
  batchSize?: number
  onBatchComplete?: (results: T[]) => void
  onBatchError?: (error: KError, batch: string[]) => void
  trx?: Knex.Transaction
}

/**
 * Update records matching the where clause and return the updated entries.
 *
 * @param options.batchSize - When 0 (default), updates all matching records
 *   in a single query. When > 0, fetches matching IDs first, then updates
 *   in batches of the given size.
 * @param options.onBatchComplete - Called after each batch succeeds
 * @param options.onBatchError - Called when a batch fails. The batch is
 *   skipped and processing continues with the next one.
 *
 * @example
 * ```ts
 * const updated = await k.updateMany(usersModel, {
 *   where: { role: "viewer" },
 *   data: { role: "member" },
 * })
 * ```
 */
const updateMany =
  ({ db }: KConfig) =>
  async <T extends Record<string, unknown>>(
    model: Model<T>,
    {
      where,
      data,
      batchSize = 0,
      onBatchComplete,
      onBatchError,
      trx,
    }: UpdateManyOptions<T>
  ): Promise<T[]> => {
    const conn = trx ?? db

    // Single query — update all matching at once
    if (batchSize === 0) {
      const query = applyWhere(
        conn<Record<string, unknown>>(model.table),
        where,
        model.table
      )
      const updated = await query.update(data).returning("*")

      return updated as T[]
    }

    // Batched — find matching IDs first, then update in chunks
    const idsQuery = applyWhere(
      conn(model.table).select("id"),
      where,
      model.table
    )
    const rows = (await idsQuery) as Array<{ id: string }>
    const ids = rows.map(row => row.id)
    const batches = splitInGroupsOf(batchSize, ids)
    const results: T[] = []

    for (const [batchIndex, batch] of batches.entries()) {
      try {
        const updated = await conn<Record<string, unknown>>(model.table)
          .whereIn("id", batch)
          .update(data)
          .returning("*")

        const typed = updated as T[]

        results.push(...typed)
        onBatchComplete?.(typed)
      } catch (error) {
        const kError = new KError(
          `@asd14/k/updateMany: batch ${String(batchIndex + 1)} failed for '${model.table}'`,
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

export { updateMany }
export type { UpdateManyOptions }
