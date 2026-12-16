import type { Context } from "#self/context.ts"
import type {
  Models,
  PrimaryKeyOf,
  Row,
  TableName,
  Where,
} from "#self/types.ts"
import type { BatchOptions } from "#self/utils/run-batches.ts"
import { writeMatching } from "#self/utils/write-matching.ts"

const bindDeleteMany =
  <M extends Models>(context: Context) =>
  async <const T extends TableName>(
    table: T,
    {
      where,
      ...batchOptions
    }: { readonly where: Where<M, T> } & BatchOptions<
      Row<T>[PrimaryKeyOf<M, T>],
      number
    >
  ): Promise<number> => {
    const counts = await writeMatching(
      context,
      table,
      { fn: "deleteMany", where, ...batchOptions },
      async query => {
        const count: unknown = await query.delete()

        return Number(count)
      }
    )

    return counts.reduce((total, count) => total + count, 0)
  }

type DeleteManyFn<M extends Models> = ReturnType<typeof bindDeleteMany<M>>

export { bindDeleteMany }
export type { DeleteManyFn }
