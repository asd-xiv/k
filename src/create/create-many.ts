import { insertRows } from "./utils/insert-rows.ts"
import type { Context } from "#self/context.ts"
import type { InsertRow, Row, TableName } from "#self/types.ts"
import { runBatches } from "#self/utils/run-batches.ts"
import type { BatchOptions } from "#self/utils/run-batches.ts"

const bindCreateMany =
  (context: Context) =>
  async <const T extends TableName>(
    table: T,
    {
      data,
      ...batchOptions
    }: { readonly data: readonly InsertRow<T>[] } & BatchOptions<
      InsertRow<T>,
      Row<T>[]
    >
  ): Promise<Row<T>[]> => {
    const results = await runBatches(
      context.db,
      data,
      batchOptions,
      async (db, batch) =>
        // The database returns the rows knex's `Tables` declares, which
        // TypeScript cannot follow
        (await insertRows({ ...context, db }, table, batch)) as Row<T>[]
    )

    return results.flat()
  }

type CreateManyFn = ReturnType<typeof bindCreateMany>

export { bindCreateMany }
export type { CreateManyFn }
