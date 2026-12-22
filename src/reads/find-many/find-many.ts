import type {
  CheckInclude,
  FindManyOptions,
  Include,
  Result,
} from "../types.ts"
import { runReadPlan } from "../utils/run-read-plan.ts"
import { toReadPlan } from "../utils/to-read-plan.ts"
import type { Context } from "#self/context.ts"
import type {
  CallOptions,
  ColumnName,
  Models,
  NoKeys,
  TableName,
} from "#self/types.ts"

const buildFindMany =
  <M extends Models>(context: Context) =>
  async <
    const T extends TableName,
    const F extends ColumnName<T>,
    const I extends Include<M, T> = NoKeys,
  >(
    table: T,
    options: FindManyOptions<M, T, F, I & CheckInclude<M, T, I>> & CallOptions
  ): Promise<Result<M, T, { fields: F[]; include: I }>[]> => {
    const rows = await runReadPlan(
      toReadPlan(context, table, options, {
        fn: "findMany",
        label: options.label,
      })
    )

    // k builds each row from `fields` and `include`, the shape `Result`
    // declares, which TypeScript cannot follow
    return rows as Result<M, T, { fields: F[]; include: I }>[]
  }

type FindManyFn<M extends Models> = ReturnType<typeof buildFindMany<M>>

export { buildFindMany }
export type { FindManyFn }
