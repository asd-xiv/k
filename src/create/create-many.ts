import { insertRows } from "./utils/insert-rows.ts"
import type { Context } from "#self/context.ts"
import type {
  CallOptions,
  ColumnName,
  Fields,
  Insertable,
  PickFromTable,
  TableName,
} from "#self/types.ts"
import { getFields } from "#self/utils/get-fields.ts"
import { runBatches } from "#self/utils/run-batches.ts"
import type { BatchOptions } from "#self/utils/run-batches.ts"

const bindCreateMany =
  (context: Context) =>
  async <const T extends TableName, const F extends ColumnName<T>>(
    table: T,
    {
      data,
      fields,
      label,
      ...batchOptions
    }: {
      readonly data: readonly Insertable<T>[]
      /** The columns of each new row to return, sent as the statement's `RETURNING` */
      readonly fields: Fields<T, F>
    } & CallOptions &
      BatchOptions<Insertable<T>, PickFromTable<T, F>[]>
  ): Promise<PickFromTable<T, F>[]> => {
    const columns = getFields(fields, { fn: "createMany", name: table })
    const results = await runBatches(
      context.db,
      data,
      { fn: "createMany", ...batchOptions },
      async (db, batch) =>
        // The database returns the rows knex's `Tables` declares, which
        // TypeScript cannot follow
        (await insertRows({ ...context, db }, table, batch, {
          fn: "createMany",
          label,
          fields: columns,
        })) as PickFromTable<T, F>[]
    )

    return results.flat()
  }

type CreateManyFn = ReturnType<typeof bindCreateMany>

export { bindCreateMany }
export type { CreateManyFn }
