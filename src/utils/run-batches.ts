import { splitInGroupsOf } from "@asd14/m"
import type { Knex } from "knex"

import { KValidationError } from "#self/k-error.ts"
import { formatShape } from "#self/utils/format-shape.ts"

/**
 * Write in batches of `batchSize` items, one statement each. Without
 * `batchSize`, one statement writes them all
 */
type BatchOptions<I, R> =
  | {
      readonly batchSize?: undefined
      readonly onBatchComplete?: never
      readonly onBatchError?: never
    }
  | {
      /** The most items each statement writes */
      readonly batchSize: number

      /** Called after each batch, with what it wrote */
      readonly onBatchComplete?: (result: R) => void

      /**
       * Called when a batch fails. With it, each batch runs in a transaction
       * of its own, a savepoint inside the caller's, so a failed batch
       * undoes only itself and the next one runs. Rethrow to stop. Without
       * it, all batches run in one transaction: a failure undoes them all
       */
      readonly onBatchError?: (error: unknown, batch: I[]) => void
    }

/**
 * Run a write on items in batches, all in one transaction, or each in its own
 * when `onBatchError` handles a failure
 *
 * @throws {KValidationError} On a `batchSize` that is not a positive integer
 */
const runBatches = async <I, R>(
  db: Knex,
  items: readonly I[],
  {
    fn,
    batchSize,
    onBatchComplete,
    onBatchError,
  }: BatchOptions<I, R> & { readonly fn: string },
  write: (db: Knex, batch: I[]) => Promise<R>
): Promise<R[]> => {
  if (
    batchSize !== undefined &&
    (!Number.isInteger(batchSize) || batchSize < 1)
  ) {
    throw new KValidationError(
      `@asd14/k/${fn}: the batchSize must be a positive integer, got ${typeof batchSize === "number" ? String(batchSize) : formatShape(batchSize)}`
    )
  }

  if (items.length === 0) return []

  const batches = splitInGroupsOf(batchSize ?? items.length, [...items])
  const results: R[] = []
  const complete = (result: R) => {
    results.push(result)
    onBatchComplete?.(result)
  }

  if (onBatchError !== undefined) {
    for (const batch of batches) {
      try {
        complete(await db.transaction(trx => write(trx, batch)))
      } catch (error) {
        onBatchError(error, batch)
      }
    }

    return results
  }

  const writeAll = async (trx: Knex) => {
    for (const batch of batches) complete(await write(trx, batch))

    return results
  }

  return batches.length === 1 ? writeAll(db) : db.transaction(writeAll)
}

export { runBatches }
export type { BatchOptions }
