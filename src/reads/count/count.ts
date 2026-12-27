import type { Context } from "#self/context.ts"
import type { CallOptions, Models, TableName, Where } from "#self/types.ts"
import { applyWhere } from "#self/utils/apply-where.ts"
import { getWhere } from "#self/utils/get-where.ts"
import { labelQuery } from "#self/utils/label-query.ts"
import { queryRows } from "#self/utils/query-rows.ts"

const buildCount =
  <M extends Models>(context: Context) =>
  async <const T extends TableName>(
    table: T,
    { where, label }: { where?: Where<M, T> } & CallOptions = {}
  ): Promise<number> => {
    const place = { fn: "count", name: table }
    const query = context.db(table)

    if (where !== undefined) {
      applyWhere(context, query, table, getWhere(where, place), place)
    }

    const [row] = await queryRows(
      labelQuery(query.count({ count: "*" }), { fn: "count", table, label }),
      { fn: "count" }
    )

    // node-postgres returns a count as a string, since it can pass 2^53
    return Number(row?.["count"])
  }

type CountFn<M extends Models> = ReturnType<typeof buildCount<M>>

export { buildCount }
export type { CountFn }
