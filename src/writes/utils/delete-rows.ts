import type { Knex } from "knex"

import { labelQuery } from "#self/utils/label-query.ts"
import type { KQueryContext } from "#self/utils/label-query.ts"

/**
 * Delete the rows a query matches, in one statement, and return how many it
 * deleted
 */
const deleteRows = async (
  query: Knex.QueryBuilder,
  call: KQueryContext
): Promise<number> => {
  const count: unknown = await labelQuery(query, call).delete()

  return Number(count)
}

export { deleteRows }
