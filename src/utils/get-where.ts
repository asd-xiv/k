import { isPlainObject } from "@asd14/m/type-guard"

import { formatShape } from "./format-shape.ts"
import { KValidationError } from "#self/k-error.ts"

/**
 * Get the filter of a read or a write. A value without keys, eg. a function,
 * would filter by nothing and match every row
 *
 * @throws {KValidationError} On a value other than a plain object
 *
 * @example
 * getWhere({ id: 1 }, { fn: "count", name: "todos" }) // => { id: 1 }
 */
const getWhere = (
  input: unknown,
  {
    fn,
    name,
  }: {
    /** The k function the caller called, for an error message */
    fn: string
    /** The read or the table the filter belongs to, eg. `todos.comments`, for an error message */
    name: string
  }
): object => {
  if (!isPlainObject(input)) {
    throw new KValidationError(
      `@asd14/k/${fn}: the where of '${name}' must be an object, got ${formatShape(input)}`
    )
  }

  return input
}

export { getWhere }
