import type { PlainObject } from "@asd14/m/types"
import type { KConfig } from "../build-k.js"
import { findMany } from "./find-many.js"
import type { BaseFindOptions, IncludeValue } from "./find.types.js"
import type {
  FindResult,
  Model,
  ModelDBShape,
  ModelHasOne,
  ModelHasMany,
} from "../types.js"

/**
 * Find a single record by criteria.
 *
 * @returns The matching record, or `undefined` if not found
 *
 * @example
 * ```ts
 * const user = await k.findOne(usersModel, {
 *   where: { id: userId },
 *   fields: ["id", "name", "email"],
 * })
 * // => { id, name, email } | undefined
 * ```
 */
const findOne = (config: KConfig) => {
  const boundFindMany = findMany(config)

  return async <
    M extends Model<any, any, any>,
    T extends ModelDBShape<M> = ModelDBShape<M>,
    HO extends Record<string, PlainObject> = ModelHasOne<M>,
    HM extends Record<string, PlainObject | [PlainObject, PlainObject]> =
      ModelHasMany<M>,
    F extends keyof T & string = keyof T & string,
    // `const` forces TypeScript to infer literal field names from arrays (["id", "name"] → "id" | "name").
    const I extends Record<string, IncludeValue> = never,
  >(
    model: M,
    options: BaseFindOptions<T, F, I>
  ): Promise<FindResult<T, HO, HM, F, I> | undefined> => {
    const results = await boundFindMany(model, {
      fields: options.fields as unknown as (keyof T & string)[],
      where: options.where,
      includes: options.includes as unknown as Record<string, IncludeValue>,
      trx: options.trx,
      limit: 1,
    })

    return results[0] as FindResult<T, HO, HM, F, I> | undefined
  }
}

export { findOne }
export type { BaseFindOptions as FindOneOptions }
