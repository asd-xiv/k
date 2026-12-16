import { updateRows } from "./utils/update-rows.ts"
import { readModel } from "#self/context.ts"
import type { Context } from "#self/context.ts"
import { KNotFoundError } from "#self/k-error.ts"
import type {
  Models,
  PrimaryKeyOf,
  Row,
  TableName,
  UpdateRow,
} from "#self/types.ts"
import { getId } from "#self/utils/get-id.ts"

const bindUpdateOne =
  <M extends Models>(context: Context) =>
  async <const T extends TableName>(
    table: T,
    {
      where,
      data,
    }: {
      readonly where: Pick<Row<T>, PrimaryKeyOf<M, T>>
      readonly data: UpdateRow<T>
    }
  ): Promise<Row<T>> => {
    const { primaryKey } = readModel(context, table)
    const id = getId(primaryKey, where, { fn: "updateOne", table })
    const [row] = await updateRows(context, table, {
      query: context.db(table).where(primaryKey, id),
      data,
    })

    if (row === undefined) {
      throw new KNotFoundError(
        `@asd14/k/updateOne: no '${String(table)}' row has ${primaryKey} '${String(id)}'`
      )
    }

    // The database returns the rows knex's `Tables` declares, which
    // TypeScript cannot follow
    return row as Row<T>
  }

type UpdateOneFn<M extends Models> = ReturnType<typeof bindUpdateOne<M>>

export { bindUpdateOne }
export type { UpdateOneFn }
