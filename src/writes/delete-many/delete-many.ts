import type { BatchOptions } from "../utils/run-batches.ts"
import { writeMatching } from "../utils/write-matching.ts"
import type { Context } from "#self/context.ts"
import type {
  CallOptions,
  Models,
  PrimaryKeyOf,
  Selectable,
  TableName,
  Where,
} from "#self/types.ts"

const buildDeleteMany =
  <M extends Models>(context: Context) =>
  async <const T extends TableName>(
    table: T,
    {
      where,
      label,
      batch,
    }: {
      where: Where<M, T>
      /** Delete in batches of `size` rows. Without it, one statement deletes them all */
      batch?: BatchOptions<Selectable<T>[PrimaryKeyOf<M, T>], number>
    } & CallOptions
  ): Promise<number> => {
    const counts = await writeMatching(
      context,
      table,
      { fn: "deleteMany", label, where, batch },
      async query => {
        const count: unknown = await query.delete()

        return Number(count)
      }
    )

    return counts.reduce((total, count) => total + count, 0)
  }

type DeleteManyFn<M extends Models> = ReturnType<typeof buildDeleteMany<M>>

export { buildDeleteMany }
export type { DeleteManyFn }
