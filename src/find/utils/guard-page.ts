import { KValidationError } from "#self/k-error.ts"

const isCount = (input: number): boolean =>
  Number.isInteger(input) && input >= 0

/**
 * Check the page of a read: a `limit` that is a count or `Infinity`, and an
 * `offset` that is a count
 *
 * @throws {KValidationError} On any other `limit` or `offset`
 */
const guardPage = (
  { limit, offset }: { limit: number; offset: number },
  { fn }: { fn: string }
): void => {
  if (!(isCount(limit) || limit === Infinity) || !isCount(offset)) {
    throw new KValidationError(
      `@asd14/k/${fn}: limit must be a count or Infinity, and offset a count, got '${String(limit)}' and '${String(offset)}'`
    )
  }
}

export { guardPage }
