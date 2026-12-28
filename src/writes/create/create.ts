import { insertRows } from "../utils/insert-rows.ts"
import { getModel } from "#self/context.ts"
import type { Context } from "#self/context.ts"
import { KError } from "#self/k-error.ts"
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

const buildCreate =
  <M extends Models>(context: Context) =>
  async <const T extends TableName, const F extends ColumnName<T>>(
    table: T,
    {
      data,
      fields,
      label,
    }: {
      data: Insertable<T>
      /** The columns of the new row to return, sent as the statement's `RETURNING`. Must name the primary key */
      fields: Fields<T, F, PrimaryKeyOf<M, T>>
    } & CallOptions
  ): Promise<PickFromTable<T, F>> => {
    const { primaryKey } = getModel(context, table)
    const columns = getFields(fields, {
      fn: "create",
      name: table,
      primaryKey,
    })
    const [row] = await insertRows(context, table, [data], {
      fn: "create",
      label,
      fields: columns,
    })

    if (row === undefined) {
      throw new KError(`@asd14/k/create: '${String(table)}' returned no row`)
    }

    // The database returns the rows knex's `Tables` declares, which
    // TypeScript cannot follow
    return row as PickFromTable<T, F>
  }

type CreateFn<M extends Models> = ReturnType<typeof buildCreate<M>>

export { buildCreate }
export type { CreateFn }
