import { type } from "@asd14/m/any-value"
import { isArray, isPlainObject } from "@asd14/m/type-guard"
import type { Knex } from "knex"

import { labelQuery } from "./label-query.ts"
import type { KQueryContext } from "./label-query.ts"
import { KError } from "#self/k-error.ts"

/**
 * Run a query that returns rows, and check that it did, because knex types a
 * query's result as `any`
 *
 * @throws {KError} When the query returns anything but an array of plain
 *   objects, eg. an app's `postProcessResponse` turns each row into a class
 *   instance
 */
const queryRows = async (
  query: Knex.QueryBuilder,
  call: KQueryContext
): Promise<Record<string, unknown>[]> => {
  const rows: unknown = await labelQuery(query, call)

  if (!isArray(rows) || !rows.every(isPlainObject)) {
    const got = isArray(rows)
      ? `Array of ${type(rows.find(row => !isPlainObject(row)))}`
      : type(rows)

    throw new KError(
      `@asd14/k/${call.fn}: knex must return the rows as an array of plain objects, got ${got}. Check postProcessResponse in the knex config`
    )
  }

  return rows
}

export { queryRows }
