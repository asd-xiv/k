import { getId } from "../utils/get-id.ts"
import { readModel } from "#self/context.ts"
import type { Context } from "#self/context.ts"
import { KNotFoundError } from "#self/k-error.ts"
import type {
  CallOptions,
  Models,
  PrimaryKeyOf,
  Selectable,
  TableName,
} from "#self/types.ts"
import { formatKey } from "#self/utils/format-key.ts"
import { labelQuery } from "#self/utils/label-query.ts"

const buildDeleteOne =
  <M extends Models>(context: Context) =>
  async <const T extends TableName>(
    table: T,
    {
      where,
      label,
    }: { where: Pick<Selectable<T>, PrimaryKeyOf<M, T>> } & CallOptions
  ): Promise<void> => {
    const { primaryKey } = readModel(context, table)
    const id = getId(primaryKey, where, { fn: "deleteOne", table })
    const count: unknown = await labelQuery(
      context.db(table).where(primaryKey, id),
      { fn: "deleteOne", table, label }
    ).delete()

    if (Number(count) === 0) {
      throw new KNotFoundError(
        `@asd14/k/deleteOne: no '${String(table)}' row has ${primaryKey} '${formatKey(id)}'`
      )
    }
  }

type DeleteOneFn<M extends Models> = ReturnType<typeof buildDeleteOne<M>>

export { buildDeleteOne }
export type { DeleteOneFn }
