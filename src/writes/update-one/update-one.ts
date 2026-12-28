import { getId } from "../utils/get-id.ts"
import { updateRows } from "../utils/update-rows.ts"
import { getModel } from "#self/context.ts"
import type { Context } from "#self/context.ts"
import { KNotFoundError } from "#self/k-error.ts"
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
} from "#self/types.ts"
import { formatKey } from "#self/utils/format-key.ts"
import { getFields } from "#self/utils/get-fields.ts"

const buildUpdateOne =
  <M extends Models>(context: Context) =>
  async <const T extends TableName, const F extends ColumnName<T>>(
    table: T,
    {
      where,
      data,
      fields,
      label,
    }: {
      where: Pick<Selectable<T>, PrimaryKeyOf<M, T>>
      data: Updateable<T>
      /** The columns of the updated row to return, sent as the statement's `RETURNING`. Must name the primary key */
      fields: Fields<T, F, PrimaryKeyOf<M, T>>
    } & CallOptions
  ): Promise<PickFromTable<T, F>> => {
    const { primaryKey } = getModel(context, table)
    const id = getId(primaryKey, where, { fn: "updateOne", table })
    const columns = getFields(fields, {
      fn: "updateOne",
      name: table,
      primaryKey,
    })
    const [row] = await updateRows(context, table, {
      fn: "updateOne",
      label,
      query: context.db(table).where(primaryKey, id),
      data,
      fields: columns,
    })

    if (row === undefined) {
      throw new KNotFoundError(
        `@asd14/k/updateOne: no '${String(table)}' row has ${primaryKey} '${formatKey(id)}'`
      )
    }

    // The database returns the rows knex's `Tables` declares, which
    // TypeScript cannot follow
    return row as PickFromTable<T, F>
  }

type UpdateOneFn<M extends Models> = ReturnType<typeof buildUpdateOne<M>>

export { buildUpdateOne }
export type { UpdateOneFn }
