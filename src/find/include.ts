import type { Simplify } from "@asd14/m/types"

import type {
  CheckInclude,
  Include,
  IncludedOf,
  LinkKeysOf,
} from "./find.types.ts"
import { attachIncludes } from "./utils/attach-includes.ts"
import { getRelation } from "./utils/read-rows.ts"
import type { Context } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"
import type { Models, Row, TableName } from "#self/types.ts"

const bindInclude =
  <M extends Models>(context: Context) =>
  async <
    const T extends TableName,
    const I extends Include<M, T>,
    R extends Pick<Row<T>, LinkKeysOf<M, T, I>>,
  >(
    table: T,
    rows: readonly R[],
    include: I & CheckInclude<M, T, I>
  ): Promise<Simplify<R & IncludedOf<M, T, { include: I }>>[]> => {
    // The rows come from the caller, the one place a row can lack the column
    // a relation links by. k's own reads select it
    for (const alias of Object.keys(include)) {
      const { sourceKey } = getRelation(context, table, alias, {
        fn: "include",
      })

      if (!rows.every(row => Object.hasOwn(row, sourceKey))) {
        throw new KValidationError(
          `@asd14/k/include: '${String(table)}.${alias}' links by '${sourceKey}', which the rows lack`
        )
      }
    }

    const withIncludes = await attachIncludes(context, table, rows, include, {
      fn: "include",
    })

    // The database returns the rows knex's `Tables` declares, which
    // TypeScript cannot follow
    return withIncludes as Simplify<R & IncludedOf<M, T, { include: I }>>[]
  }

type IncludeFn<M extends Models> = ReturnType<typeof bindInclude<M>>

export { bindInclude }
export type { IncludeFn }
