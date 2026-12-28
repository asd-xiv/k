import { read } from "@asd14/m/object"
import { isPlainObject } from "@asd14/m/type-guard"
import type { Simplify } from "@asd14/m/types"

import type { CheckInclude, Include, IncludedOf, LinkKeysOf } from "../types.ts"
import { runIncludePlans } from "../utils/run-read-plan.ts"
import { toIncludePlans } from "../utils/to-read-plan.ts"
import type { Context, RuntimeRow } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"
import type { CallOptions, Models, Selectable, TableName } from "#self/types.ts"
import { formatShape } from "#self/utils/format-shape.ts"
import { isValue } from "#self/utils/is-value.ts"

const buildInclude =
  <M extends Models>(context: Context) =>
  async <
    const T extends TableName,
    const I extends Include<M, T>,
    R extends Pick<Selectable<T>, LinkKeysOf<M, T, I>>,
  >(
    table: T,
    {
      rows,
      include,
      label,
    }: CallOptions & {
      /**
       * The rows to add relations to, as any knex query read them. Each needs the
       * column a relation links by, eg. `id` for `comments`
       */
      rows: readonly R[]
      /** The relations to read for each row, by name */
      include: I & CheckInclude<M, T, I>
    }
  ): Promise<Simplify<R & IncludedOf<M, T, { include: I }>>[]> => {
    if (!isPlainObject(include)) {
      throw new KValidationError(
        `@asd14/k/include: the include of '${String(table)}' must be an object, got ${formatShape(include)}`
      )
    }

    const includes = toIncludePlans(context, table, include, {
      fn: "include",
      table,
      label,
    })

    // The rows come from the caller, the one place a row can lack the column
    // a relation links by, or hold a value no query takes, eg. an object. k's
    // own reads select the column from the database
    const runtimeRows: readonly RuntimeRow[] = rows

    for (const { alias, sourceKey } of includes) {
      const links = runtimeRows.map(row => read(sourceKey, row))
      const index = links.findIndex(link => !isValue(link))

      if (index !== -1) {
        throw new KValidationError(
          `@asd14/k/include: '${String(table)}.${alias}' links by '${sourceKey}', so the '${sourceKey}' of each row must be a string, number, boolean, bigint, Date, Buffer or null, got ${formatShape(links[index])} in rows[${String(index)}]`
        )
      }
    }

    const withIncludes = await runIncludePlans(includes, runtimeRows, {
      fn: "include",
    })

    // k builds each row from the caller's row and `include`, the shape
    // `IncludedOf` declares, which TypeScript cannot follow
    return withIncludes as Simplify<R & IncludedOf<M, T, { include: I }>>[]
  }

type IncludeFn<M extends Models> = ReturnType<typeof buildInclude<M>>

export { buildInclude }
export type { IncludeFn }
