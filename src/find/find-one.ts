import type {
  CheckInclude,
  FindOneOptions,
  Include,
  Result,
} from "./find.types.ts"
import { runReadPlan } from "./utils/run-read-plan.ts"
import { toReadPlan } from "./utils/to-read-plan.ts"
import type { Context } from "#self/context.ts"
import type {
  CallOptions,
  ColumnName,
  Models,
  NoKeys,
  TableName,
} from "#self/types.ts"

const bindFindOne =
  <M extends Models>(context: Context) =>
  async <
    const T extends TableName,
    const F extends ColumnName<T>,
    const I extends Include<M, T> = NoKeys,
  >(
    table: T,
    options: FindOneOptions<M, T, F, I & CheckInclude<M, T, I>> & CallOptions
  ): Promise<Result<M, T, { fields: F[]; include: I }> | undefined> => {
    const [row] = await runReadPlan(
      toReadPlan(
        context,
        table,
        { ...options, limit: 1 },
        { fn: "findOne", label: options.label }
      )
    )

    // k builds each row from `fields` and `include`, the shape `Result`
    // declares, which TypeScript cannot follow
    return row as Result<M, T, { fields: F[]; include: I }> | undefined
  }

type FindOneFn<M extends Models> = ReturnType<typeof bindFindOne<M>>

export { bindFindOne }
export type { FindOneFn }
