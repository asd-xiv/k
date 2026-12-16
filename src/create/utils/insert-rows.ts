import { readModel } from "#self/context.ts"
import type { Context, RuntimeRow } from "#self/context.ts"
import { queryRows } from "#self/utils/query-rows.ts"
import { transformRow } from "#self/utils/transform-row.ts"

/** Insert rows in one statement, with the table's write and read transforms */
const insertRows = async (
  context: Context,
  table: string,
  rows: readonly object[]
): Promise<RuntimeRow[]> => {
  const { readers, writers } = readModel(context, table)
  const created = await queryRows(
    context
      .db(table)
      .insert(rows.map(row => transformRow(writers, row)))
      .returning("*")
  )

  return created.map(row => transformRow(readers, row))
}

export { insertRows }
