import type { Knex } from "knex"

import { readModel } from "#self/context.ts"
import type { Context, RuntimeRow } from "#self/context.ts"
import { queryRows } from "#self/utils/query-rows.ts"
import { transformRow } from "#self/utils/transform-row.ts"

/**
 * Update the rows a query matches, in one statement, with the table's write
 * and read transforms, and return them
 */
const updateRows = async (
  context: Context,
  table: string,
  { query, data }: { query: Knex.QueryBuilder; data: object }
): Promise<RuntimeRow[]> => {
  const { readers, writers } = readModel(context, table)
  const rows = await queryRows(
    query.update(transformRow(writers, data)).returning("*")
  )

  return rows.map(row => transformRow(readers, row))
}

export { updateRows }
