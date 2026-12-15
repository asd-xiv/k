import type { PlainObject } from "@asd14/m/types"
import type { KConfig } from "../build-k.js"
import { findOne } from "./find-one.js"
import { KNotFoundError } from "../k-error.js"
import type { BaseFindOptions, IncludeValue } from "./find.types.js"
import type {
  FindResult,
  Model,
  ModelDBShape,
  ModelHasOne,
  ModelHasMany,
} from "../types.js"

/**
 * Get a single record by criteria. Throws if not found.
 *
 * Use `getOne` when the record is expected to exist — e.g. fetching
 * a resource by ID after authentication. Use `findOne` when absence
 * is a valid outcome.
 *
 * @throws {KNotFoundError} when no record matches
 *
 * @example
 * ```ts
 * const user = await k.getOne(usersModel, {
 *   where: { id: userId },
 *   fields: ["id", "name"],
 * })
 * // => { id, name } — guaranteed to exist
 * ```
 */
const getOne = (config: KConfig) => {
  const boundFindOne = findOne(config)

  return async <
    M extends Model<any, any, any>,
    T extends ModelDBShape<M> = ModelDBShape<M>,
    HO extends Record<string, PlainObject> = ModelHasOne<M>,
    HM extends Record<string, PlainObject | [PlainObject, PlainObject]> =
      ModelHasMany<M>,
    F extends keyof T & string = keyof T & string,
    const I extends Record<string, IncludeValue> = never,
  >(
    model: M,
    options: BaseFindOptions<T, F, I>
  ): Promise<FindResult<T, HO, HM, F, I>> => {
    const result = await boundFindOne(
      model,
      options as unknown as BaseFindOptions<T, F, I>
    )

    if (!result) {
      throw new KNotFoundError(
        `@asd14/k/getOne: no record in '${model.table}' for where=${JSON.stringify(options.where)}`
      )
    }

    return result
  }
}

export { getOne }
export type { BaseFindOptions as GetOneOptions }
