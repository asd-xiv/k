import { insertRows } from "../utils/insert-rows.ts"
import { runBatches } from "../utils/run-batches.ts"
import type { BatchOptions } from "../utils/run-batches.ts"
import { getModel } from "#self/context.ts"
import type { Context } from "#self/context.ts"
import type {
  CallOptions,
  ColumnName,
  Fields,
  Insertable,
  Models,
  PickFromTable,
  PrimaryKeyOf,
  TableName,
} from "#self/types.ts"
import { getFields } from "#self/utils/get-fields.ts"

const buildCreateMany =
  <M extends Models>(context: Context) =>
  async <const T extends TableName, const F extends ColumnName<T>>(
    table: T,
    {
      data,
      fields,
      label,
      batch,
    }: {
      data: readonly Insertable<T>[]
      /** The columns of each new row to return, sent as the statement's `RETURNING`. Must name the primary key */
      fields: Fields<T, F, PrimaryKeyOf<M, T>>
      /** Write in batches of `size` rows. Without it, one statement writes them all */
      batch?: BatchOptions<Insertable<T>, PickFromTable<T, F>[]>
    } & CallOptions
  ): Promise<PickFromTable<T, F>[]> => {
    const { primaryKey } = getModel(context, table)
    const columns = getFields(fields, {
      fn: "createMany",
      name: table,
      primaryKey,
    })
    const results = await runBatches(
      context.db,
      data,
      { fn: "createMany", batch },
      async (db, rows) =>
        // The database returns the rows knex's `Tables` declares, which
        // TypeScript cannot follow
        (await insertRows({ ...context, db }, table, rows, {
          fn: "createMany",
          label,
          fields: columns,
        })) as PickFromTable<T, F>[]
    )

    return results.flat()
  }

type CreateManyFn<M extends Models> = ReturnType<typeof buildCreateMany<M>>

export { buildCreateMany }
export type { CreateManyFn }
