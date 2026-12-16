import type {
  CheckInclude,
  FindManyOptions,
  Include,
  Result,
} from "./find.types.ts"
import { findRows } from "./utils/find-rows.ts"
import type { Context } from "#self/context.ts"
import type { Column, Models, NoKeys, TableName } from "#self/types.ts"

const bindFindMany =
  <M extends Models>(context: Context) =>
  async <
    const T extends TableName,
    const F extends Column<T>,
    const I extends Include<M, T> = NoKeys,
  >(
    table: T,
    options: FindManyOptions<M, T, F, I & CheckInclude<M, T, I>>
  ): Promise<Result<M, T, { fields: F[]; include: I }>[]> => {
    const rows = await findRows(context, table, options, { fn: "findMany" })

    // The database returns the rows knex's `Tables` declares, which
    // TypeScript cannot follow
    return rows as Result<M, T, { fields: F[]; include: I }>[]
  }

type FindManyFn<M extends Models> = ReturnType<typeof bindFindMany<M>>

export { bindFindMany }
export type { FindManyFn }
