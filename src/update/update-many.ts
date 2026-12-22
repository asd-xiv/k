import { updateRows } from "./utils/update-rows.ts"
import type { Context } from "#self/context.ts"
import type {
  CallOptions,
  Column,
  Fields,
  Models,
  PrimaryKeyOf,
  PickFromTable,
  Row,
  TableName,
  UpdateRow,
  Where,
} from "#self/types.ts"
import { getFields } from "#self/utils/get-fields.ts"
import type { BatchOptions } from "#self/utils/run-batches.ts"
import { writeMatching } from "#self/utils/write-matching.ts"

const bindUpdateMany =
  <M extends Models>(context: Context) =>
  async <const T extends TableName, const F extends Column<T>>(
    table: T,
    {
      where,
      data,
      fields,
      label,
      ...batchOptions
    }: {
      readonly where: Where<M, T>
      readonly data: UpdateRow<T>
      /** The columns of each updated row to return, sent as the statement's `RETURNING` */
      readonly fields: Fields<T, F>
    } & CallOptions &
      BatchOptions<Row<T>[PrimaryKeyOf<M, T>], PickFromTable<T, F>[]>
  ): Promise<PickFromTable<T, F>[]> => {
    const columns = getFields(fields, { fn: "updateMany", name: table })
    const results = await writeMatching(
      context,
      table,
      { fn: "updateMany", label, where, ...batchOptions },
      async query =>
        // The database returns the rows knex's `Tables` declares, which
        // TypeScript cannot follow
        (await updateRows(context, table, {
          fn: "updateMany",
          query,
          data,
          fields: columns,
        })) as PickFromTable<T, F>[]
    )

    return results.flat()
  }

type UpdateManyFn<M extends Models> = ReturnType<typeof bindUpdateMany<M>>

export { bindUpdateMany }
export type { UpdateManyFn }
