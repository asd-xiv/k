import { splitInGroupsOf } from "@asd14/m/array"
import type { Knex } from "knex"

import { KValidationError } from "#self/k-error.ts"
import { formatShape } from "#self/utils/format-shape.ts"

/**
 * Write in batches of `size` items, one statement each. On `k`, each batch is
 * saved as it runs. On the `trx` of a `k.transaction`, all are saved with the
 * transaction. An error that a callback throws stops the write, and the call
 * throws it
 */
type BatchOptions<I, R> = {
  /** The most items each statement writes */
  size: number

  /** Called after each batch, with what it wrote */
  onComplete?: (result: R) => unknown

  /**
   * Called when a batch fails, after the database undoes it. The next batch
   * then runs. Throw to stop. Without it, the call throws the batch's error
   */
  onError?: (error: unknown, items: I[]) => unknown
}

/**
 * Run a write on items: once, or, with a `batch`, once per batch of them. It
 * starts no transaction, only a savepoint per batch when it runs inside one
 * and `onError` handles a failure
 *
 * @throws {KValidationError} On a `size` that is not a positive integer
 */
const runBatches = async <I, R>(
  db: Knex,
  items: readonly I[],
  { fn, batch }: { fn: string; batch?: BatchOptions<I, R> },
  write: (db: Knex, items: I[]) => Promise<R>
): Promise<R[]> => {
  if (batch === undefined) {
    return items.length === 0 ? [] : [await write(db, [...items])]
  }

  const { size, onComplete, onError } = batch

  if (!Number.isInteger(size) || size < 1) {
    throw new KValidationError(
      `@asd14/k/${fn}: 'batch.size' must be a positive integer, got ${typeof size === "number" ? String(size) : formatShape(size)}`
    )
  }

  // Postgres refuses every query after a failed one, until the transaction or
  // a savepoint in it rolls back
  const shouldUseSavepoint = onError !== undefined && db.isTransaction === true
  const results: R[] = []

  for (const batchItems of splitInGroupsOf(size, [...items])) {
    let result: R

    try {
      result = await (shouldUseSavepoint
        ? db.transaction(savepoint => write(savepoint, batchItems))
        : write(db, batchItems))
    } catch (error) {
      if (onError === undefined) throw error
      await onError(error, batchItems)
      continue
    }

    // Outside the try, or an error of `onComplete` would report a batch that
    // the database saved as failed
    results.push(result)
    await onComplete?.(result)
  }

  return results
}

export { runBatches }
export type { BatchOptions }
