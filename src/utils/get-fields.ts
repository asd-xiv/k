import { formatShape } from "./format-shape.ts"
import { KValidationError } from "#self/k-error.ts"

const isFields = (input: unknown): input is readonly string[] =>
  Array.isArray(input) &&
  input.length !== 0 &&
  input.every(field => typeof field === "string")

/**
 * Get the columns a read or a write returns. A write calls it before its first
 * query, so a batched write throws before its first batch
 *
 * @throws {KValidationError} On a value other than an array of at least one
 *   column name
 *
 * @example
 * getFields(["id"], { fn: "create", name: "todos" }) // => ["id"]
 */
const getFields = (
  input: unknown,
  {
    fn,
    name,
  }: {
    /** The k function the caller called, for an error message */
    readonly fn: string
    /** The read or the table the columns belong to, eg. `todos.comments`, for an error message */
    readonly name: string
  }
): readonly string[] => {
  if (!isFields(input)) {
    throw new KValidationError(
      `@asd14/k/${fn}: the fields of '${name}' must be an array of at least one column name, got ${Array.isArray(input) && input.length === 0 ? "[]" : formatShape(input)}`
    )
  }

  return input
}

export { getFields }
