import { KValidationError } from "#self/k-error.ts"
import { formatShape } from "#self/utils/format-shape.ts"

// knex runs parseInt on a limit and an offset, which reads 1e21 as 1. A safe
// integer reaches the database as written
const isCount = (input: number): boolean =>
  Number.isSafeInteger(input) && input >= 0

/**
 * Get the page of a read: a `limit` that is a count or `Infinity`, and an
 * `offset` that is a count
 *
 * @throws {KValidationError} On a missing `limit`, or on a `limit` or an
 *   `offset` of another value
 *
 * @example
 * getPage({ limit: 3 }, { fn: "findMany", name: "todos.comments" })
 * // => { limit: 3, offset: 0 }
 */
const getPage = (
  {
    limit,
    offset = 0,
  }: {
    readonly limit?: number
    /** @default 0 */
    readonly offset?: number
  },
  {
    fn,
    name,
  }: {
    /** The k function the caller called, for an error message */
    readonly fn: string
    /** The read the page belongs to, eg. `todos.comments`, for an error message */
    readonly name: string
  }
): { limit: number; offset: number } => {
  if (limit === undefined || !(isCount(limit) || limit === Infinity)) {
    throw new KValidationError(
      `@asd14/k/${fn}: the limit of '${name}' must be an integer from 0 to Number.MAX_SAFE_INTEGER, or Infinity, got ${typeof limit === "number" ? String(limit) : formatShape(limit)}`
    )
  }

  if (!isCount(offset)) {
    throw new KValidationError(
      `@asd14/k/${fn}: the offset of '${name}' must be an integer from 0 to Number.MAX_SAFE_INTEGER, got ${typeof offset === "number" ? String(offset) : formatShape(offset)}`
    )
  }

  return { limit, offset }
}

export { getPage }
