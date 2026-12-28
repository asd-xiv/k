import { formatShape } from "./format-shape.ts"
import { KValidationError } from "#self/k-error.ts"

const isFields = (input: unknown): input is readonly string[] =>
  Array.isArray(input) && input.every(field => typeof field === "string")

/**
 * Get the columns a read or a write returns. A write calls it before its first
 * query, so a batched write throws before its first batch
 *
 * @throws {KValidationError} On a value other than an array of column names, or
 *   an array without the primary key
 *
 * @example
 * getFields(["id"], { fn: "create", name: "todos", primaryKey: "id" })
 * // => ["id"]
 */
const getFields = (
  input: unknown,
  {
    fn,
    name,
    primaryKey,
  }: {
    /** The k function the caller called, for an error message */
    fn: string
    /** The read or the table the columns belong to, eg. `todos.comments`, for an error message */
    name: string
    /** The column that identifies a row of the table */
    primaryKey: string
  }
): readonly string[] => {
  if (!isFields(input)) {
    throw new KValidationError(
      `@asd14/k/${fn}: the fields of '${name}' must be an array of column names, got ${formatShape(input)}`
    )
  }

  if (!input.includes(primaryKey)) {
    throw new KValidationError(
      `@asd14/k/${fn}: the fields of '${name}' must name the primary key '${primaryKey}', got ${JSON.stringify(input)}`
    )
  }

  return input
}

export { getFields }
