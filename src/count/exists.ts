import type { Context } from "#self/context.ts"
import type { Models, TableName, Where } from "#self/types.ts"
import { applyWhere } from "#self/utils/apply-where.ts"
import { queryRows } from "#self/utils/query-rows.ts"

const bindExists =
  <M extends Models>(context: Context) =>
  async <const T extends TableName>(
    table: T,
    { where }: { readonly where: Where<M, T> }
  ): Promise<boolean> => {
    const query = applyWhere(context, context.db(table), table, where)
    const rows = await queryRows(
      query.select(context.db.raw("1 as k_exists")).limit(1)
    )

    return rows.length !== 0
  }

type ExistsFn<M extends Models> = ReturnType<typeof bindExists<M>>

export { bindExists }
export type { ExistsFn }
