import { KValidationError } from "#self/k-error.ts"
import { formatShape } from "#self/utils/format-shape.ts"

/**
 * Read the id from a `where` that names only the primary key, as `updateOne`
 * and `deleteOne` take
 *
 * @throws {KValidationError} On a `where` that names another column, or an id
 *   that is not a string or a number
 */
const getId = (
  primaryKey: string,
  where: object,
  { fn, table }: { fn: string; table: string }
): string | number => {
  const entries = Object.entries(where)
  const [entry] = entries

  if (
    entries.length === 1 &&
    entry?.[0] === primaryKey &&
    (typeof entry[1] === "string" || typeof entry[1] === "number")
  ) {
    return entry[1]
  }

  throw new KValidationError(
    `@asd14/k/${fn}: the where of '${table}' must name only the primary key '${primaryKey}', set to a string or a number, got ${formatShape(where)}`
  )
}

export { getId }
