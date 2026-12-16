import type {
  CheckInclude,
  FindOneOptions,
  Include,
  Result,
} from "./find.types.ts"
import { findRows } from "./utils/find-rows.ts"
import type { Context } from "#self/context.ts"
import type { Column, Models, NoKeys, TableName } from "#self/types.ts"

const bindFindOne =
  <M extends Models>(context: Context) =>
  async <
    const T extends TableName,
    const F extends Column<T>,
    const I extends Include<M, T> = NoKeys,
  >(
    table: T,
    options: FindOneOptions<M, T, F, I & CheckInclude<M, T, I>>
  ): Promise<Result<M, T, { fields: F[]; include: I }> | undefined> => {
    const [row] = await findRows(
      context,
      table,
      { ...options, limit: 1 },
      { fn: "findOne" }
    )

    // The database returns the rows knex's `Tables` declares, which
    // TypeScript cannot follow
    return row as Result<M, T, { fields: F[]; include: I }> | undefined
  }

type FindOneFn<M extends Models> = ReturnType<typeof bindFindOne<M>>

export { bindFindOne }
export type { FindOneFn }
