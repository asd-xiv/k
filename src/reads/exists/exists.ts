import type { Context } from "#self/context.ts"
import type { CallOptions, Models, TableName, Where } from "#self/types.ts"
import { applyWhere } from "#self/utils/apply-where.ts"
import { getWhere } from "#self/utils/get-where.ts"
import { labelQuery } from "#self/utils/label-query.ts"
import { queryRows } from "#self/utils/query-rows.ts"

const buildExists =
  <M extends Models>(context: Context) =>
  async <const T extends TableName>(
    table: T,
    { where, label }: { where: Where<M, T> } & CallOptions
  ): Promise<boolean> => {
    const place = { fn: "exists", name: table }
    const query = applyWhere(
      context,
      context.db(table),
      table,
      getWhere(where, place),
      place
    )
    const rows = await queryRows(
      labelQuery(query.select(context.db.raw("1 as k_exists")).limit(1), {
        fn: "exists",
        table,
        label,
      }),
      { fn: "exists" }
    )

    return rows.length !== 0
  }

type ExistsFn<M extends Models> = ReturnType<typeof buildExists<M>>

export { buildExists }
export type { ExistsFn }
