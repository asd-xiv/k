import type { BatchOptions } from "../utils/run-batches.ts"
import { updateRows } from "../utils/update-rows.ts"
import { writeMatching } from "../utils/write-matching.ts"
import { getModel } from "#self/context.ts"
import type { Context } from "#self/context.ts"
import type {
  CallOptions,
  ColumnName,
  Fields,
  Models,
  PrimaryKeyOf,
  PickFromTable,
  Selectable,
  TableName,
  Updateable,
  Where,
} from "#self/types.ts"
import { getFields } from "#self/utils/get-fields.ts"

const buildUpdateMany =
  <M extends Models>(context: Context) =>
  async <const T extends TableName, const F extends ColumnName<T>>(
    table: T,
    {
      where,
      data,
      fields,
      label,
      batch,
    }: {
      where: Where<M, T>
      data: Updateable<T>
      /** The columns of each updated row to return, sent as the statement's `RETURNING`. Must name the primary key */
      fields: Fields<T, F, PrimaryKeyOf<M, T>>
      /** Write in batches of `size` rows. Without it, one statement writes them all */
      batch?: BatchOptions<
        Selectable<T>[PrimaryKeyOf<M, T>],
        PickFromTable<T, F>[]
      >
    } & CallOptions
  ): Promise<PickFromTable<T, F>[]> => {
    const { primaryKey } = getModel(context, table)
    const columns = getFields(fields, {
      fn: "updateMany",
      name: table,
      primaryKey,
    })
    const results = await writeMatching(
      context,
      table,
      { fn: "updateMany", label, where, batch },
      async (query, { fn }) =>
        // The database returns the rows knex's `Tables` declares, which
        // TypeScript cannot follow
        (await updateRows(context, table, {
          fn,
          label,
          query,
          data,
          fields: columns,
        })) as PickFromTable<T, F>[]
    )

    return results.flat()
  }

type UpdateManyFn<M extends Models> = ReturnType<typeof buildUpdateMany<M>>

export { buildUpdateMany }
export type { UpdateManyFn }
