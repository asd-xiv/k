import { insertRows } from "./utils/insert-rows.ts"
import type { Context } from "#self/context.ts"
import { KError } from "#self/k-error.ts"
import type { InsertRow, Row, TableName } from "#self/types.ts"

const bindCreate =
  (context: Context) =>
  async <const T extends TableName>(
    table: T,
    { data }: { readonly data: InsertRow<T> }
  ): Promise<Row<T>> => {
    const [row] = await insertRows(context, table, [data])

    if (row === undefined) {
      throw new KError(`@asd14/k/create: '${String(table)}' returned no row`)
    }

    // The database returns the rows knex's `Tables` declares, which
    // TypeScript cannot follow
    return row as Row<T>
  }

type CreateFn = ReturnType<typeof bindCreate>

export { bindCreate }
export type { CreateFn }
