import type {
  CheckInclude,
  FindOneOptions,
  Include,
  Result,
} from "./find.types.ts"
import { runReadPlan } from "./utils/run-read-plan.ts"
import { toReadPlan } from "./utils/to-read-plan.ts"
import type { Context } from "#self/context.ts"
import { KNotFoundError } from "#self/k-error.ts"
import type {
  CallOptions,
  ColumnName,
  Models,
  NoKeys,
  TableName,
} from "#self/types.ts"
import { formatShape } from "#self/utils/format-shape.ts"

const bindGetOne =
  <M extends Models>(context: Context) =>
  async <
    const T extends TableName,
    const F extends ColumnName<T>,
    const I extends Include<M, T> = NoKeys,
  >(
    table: T,
    options: FindOneOptions<M, T, F, I & CheckInclude<M, T, I>> & CallOptions
  ): Promise<Result<M, T, { fields: F[]; include: I }>> => {
    const [row] = await runReadPlan(
      toReadPlan(
        context,
        table,
        { ...options, limit: 1 },
        { fn: "getOne", label: options.label }
      )
    )

    if (row === undefined) {
      throw new KNotFoundError(
        `@asd14/k/getOne: no '${String(table)}' row matches the where ${formatShape(options.where ?? {})}`
      )
    }

    // k builds each row from `fields` and `include`, the shape `Result`
    // declares, which TypeScript cannot follow
    return row as Result<M, T, { fields: F[]; include: I }>
  }

type GetOneFn<M extends Models> = ReturnType<typeof bindGetOne<M>>

export { bindGetOne }
export type { GetOneFn }
