import type { Context } from "#self/context.ts"
import type { CallOptions, Models, TableName, Where } from "#self/types.ts"
import { applyWhere } from "#self/utils/apply-where.ts"
import { labelQuery } from "#self/utils/label-query.ts"
import { queryRows } from "#self/utils/query-rows.ts"

const bindExists =
  <M extends Models>(context: Context) =>
  async <const T extends TableName>(
    table: T,
    { where, label }: { readonly where: Where<M, T> } & CallOptions
  ): Promise<boolean> => {
    const query = applyWhere(context, context.db(table), table, where, {
      fn: "exists",
      name: table,
    })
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

type ExistsFn<M extends Models> = ReturnType<typeof bindExists<M>>

export { bindExists }
export type { ExistsFn }
