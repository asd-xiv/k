import type { Knex } from "knex"

import { readModel } from "#self/context.ts"
import type { Context, RuntimeRow } from "#self/context.ts"
import { queryRows } from "#self/utils/query-rows.ts"
import { transformRow } from "#self/utils/transform-row.ts"

/**
 * Update the rows a query matches, in one statement, through the table's
 * write transforms, and return the `fields` of each, through its read
 * transforms
 */
const updateRows = async (
  context: Context,
  table: string,
  {
    fn,
    query,
    data,
    fields,
  }: {
    /** The k function the caller called, for an error message */
    fn: string
    query: Knex.QueryBuilder
    data: object
    fields: readonly string[]
  }
): Promise<RuntimeRow[]> => {
  const { readers, writers } = readModel(context, table)
  const rows = await queryRows(
    query.update(transformRow(writers, data)).returning(fields),
    { fn }
  )

  return rows.map(row => transformRow(readers, row))
}

export { updateRows }
