import { isArray, isPlainObject } from "@asd14/m"
import type { Knex } from "knex"

import { KError } from "#self/k-error.ts"

/**
 * Run a query that returns rows, and check that it did. knex types a query's
 * result as `any`
 *
 * @throws {KError} When the query returns anything but an array of objects
 */
const queryRows = async (
  query: Knex.QueryBuilder
): Promise<Record<string, unknown>[]> => {
  const rows: unknown = await query

  if (!isArray(rows) || !rows.every(isPlainObject)) {
    throw new KError(
      `@asd14/k/queryRows: the query returned no array of objects`
    )
  }

  return rows
}

export { queryRows }
