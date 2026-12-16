import { updateRows } from "./utils/update-rows.ts"
import type { Context } from "#self/context.ts"
import type {
  Models,
  PrimaryKeyOf,
  Row,
  TableName,
  UpdateRow,
  Where,
} from "#self/types.ts"
import type { BatchOptions } from "#self/utils/run-batches.ts"
import { writeMatching } from "#self/utils/write-matching.ts"

const bindUpdateMany =
  <M extends Models>(context: Context) =>
  async <const T extends TableName>(
    table: T,
    {
      where,
      data,
      ...batchOptions
    }: {
      readonly where: Where<M, T>
      readonly data: UpdateRow<T>
    } & BatchOptions<Row<T>[PrimaryKeyOf<M, T>], Row<T>[]>
  ): Promise<Row<T>[]> => {
    const results = await writeMatching(
      context,
      table,
      { fn: "updateMany", where, ...batchOptions },
      async query =>
        // The database returns the rows knex's `Tables` declares, which
        // TypeScript cannot follow
        (await updateRows(context, table, { query, data })) as Row<T>[]
    )

    return results.flat()
  }

type UpdateManyFn<M extends Models> = ReturnType<typeof bindUpdateMany<M>>

export { bindUpdateMany }
export type { UpdateManyFn }
