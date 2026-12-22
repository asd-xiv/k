import type { Context } from "#self/context.ts"
import type { CallOptions, Models, TableName, Where } from "#self/types.ts"
import { applyWhere } from "#self/utils/apply-where.ts"
import { labelQuery } from "#self/utils/label-query.ts"
import { queryRows } from "#self/utils/query-rows.ts"

const bindCount =
  <M extends Models>(context: Context) =>
  async <const T extends TableName>(
    table: T,
    { where, label }: { readonly where?: Where<M, T> } & CallOptions = {}
  ): Promise<number> => {
    const query = applyWhere(context, context.db(table), table, where ?? {}, {
      fn: "count",
      name: table,
    })
    const [row] = await queryRows(
      labelQuery(query.count({ count: "*" }), { fn: "count", table, label }),
      { fn: "count" }
    )

    // node-postgres returns a count as a string, since it can pass 2^53
    return Number(row?.["count"])
  }

type CountFn<M extends Models> = ReturnType<typeof bindCount<M>>

export { bindCount }
export type { CountFn }
