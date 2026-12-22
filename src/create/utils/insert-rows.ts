import { readModel } from "#self/context.ts"
import type { Context, RuntimeRow } from "#self/context.ts"
import { labelQuery } from "#self/utils/label-query.ts"
import type { KQueryContext } from "#self/utils/label-query.ts"
import { queryRows } from "#self/utils/query-rows.ts"
import { transformRow } from "#self/utils/transform-row.ts"

/**
 * Insert rows in one statement, through the table's write transforms, and
 * return the `fields` of each, through its read transforms
 */
const insertRows = async (
  context: Context,
  table: string,
  rows: readonly object[],
  {
    fn,
    label,
    fields,
  }: Pick<KQueryContext, "fn" | "label"> & {
    readonly fields: readonly string[]
  }
): Promise<RuntimeRow[]> => {
  const { readers, writers } = readModel(context, table)
  const created = await queryRows(
    labelQuery(
      context
        .db(table)
        .insert(rows.map(row => transformRow(writers, row)))
        .returning(fields),
      { fn, table, label }
    ),
    { fn }
  )

  return created.map(row => transformRow(readers, row))
}

export { insertRows }
