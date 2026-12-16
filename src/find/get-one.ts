import type {
  CheckInclude,
  FindOneOptions,
  Include,
  Result,
} from "./find.types.ts"
import { findRows } from "./utils/find-rows.ts"
import type { Context } from "#self/context.ts"
import { KNotFoundError } from "#self/k-error.ts"
import type { Column, Models, NoKeys, TableName } from "#self/types.ts"
import { formatShape } from "#self/utils/format-shape.ts"

const bindGetOne =
  <M extends Models>(context: Context) =>
  async <
    const T extends TableName,
    const F extends Column<T>,
    const I extends Include<M, T> = NoKeys,
  >(
    table: T,
    options: FindOneOptions<M, T, F, I & CheckInclude<M, T, I>>
  ): Promise<Result<M, T, { fields: F[]; include: I }>> => {
    const [row] = await findRows(
      context,
      table,
      { ...options, limit: 1 },
      { fn: "getOne" }
    )

    if (row === undefined) {
      throw new KNotFoundError(
        `@asd14/k/getOne: no '${String(table)}' row matches the where ${formatShape(options.where ?? {})}`
      )
    }

    // The database returns the rows knex's `Tables` declares, which
    // TypeScript cannot follow
    return row as Result<M, T, { fields: F[]; include: I }>
  }

type GetOneFn<M extends Models> = ReturnType<typeof bindGetOne<M>>

export { bindGetOne }
export type { GetOneFn }
