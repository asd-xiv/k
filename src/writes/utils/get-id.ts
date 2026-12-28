import type { Knex } from "knex"

import { KValidationError } from "#self/k-error.ts"
import { formatShape } from "#self/utils/format-shape.ts"
import { getWhere } from "#self/utils/get-where.ts"
import { isKeyValue } from "#self/utils/is-value.ts"

/**
 * Read the id from a `where` that names only the primary key, as `updateOne`
 * and `deleteOne` take
 *
 * @throws {KValidationError} On a `where` that is not an object or names
 *   another column, or on an id that cannot name a row, eg. `null`
 */
const getId = (
  primaryKey: string,
  where: unknown,
  { fn, table }: { fn: string; table: string }
): Knex.Value => {
  const entries: [string, unknown][] = Object.entries(
    getWhere(where, { fn, name: table })
  )
  const [entry] = entries

  if (
    entries.length === 1 &&
    entry?.[0] === primaryKey &&
    isKeyValue(entry[1])
  ) {
    return entry[1]
  }

  throw new KValidationError(
    `@asd14/k/${fn}: the where of '${table}' must name only the primary key '${primaryKey}', set to a string, number, boolean, bigint, Date or Buffer, got ${formatShape(where)}`
  )
}

export { getId }
