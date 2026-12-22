import { insertRows } from "./utils/insert-rows.ts"
import type { Context } from "#self/context.ts"
import { KError } from "#self/k-error.ts"
import type {
  CallOptions,
  ColumnName,
  Fields,
  Insertable,
  PickFromTable,
  TableName,
} from "#self/types.ts"
import { getFields } from "#self/utils/get-fields.ts"

const bindCreate =
  (context: Context) =>
  async <const T extends TableName, const F extends ColumnName<T>>(
    table: T,
    {
      data,
      fields,
      label,
    }: {
      readonly data: Insertable<T>
      /** The columns of the new row to return, sent as the statement's `RETURNING` */
      readonly fields: Fields<T, F>
    } & CallOptions
  ): Promise<PickFromTable<T, F>> => {
    const columns = getFields(fields, { fn: "create", name: table })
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

type CreateFn = ReturnType<typeof bindCreate>

export { bindCreate }
export type { CreateFn }
