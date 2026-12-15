import type { PlainObject } from "@asd14/m/types"
import type { KConfig } from "../build-k.ts"
import { findMany } from "./find-many.ts"
import type { BaseFindOptions, IncludeValue } from "./find.types.ts"
import type {
  FindResult,
  Model,
  ModelDBShape,
  ModelHasOne,
  ModelHasMany,
} from "../types.ts"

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
      fields: options.fields,
      where: options.where,
      includes: options.includes,
      trx: options.trx,
      limit: 1,
    })

    return results[0]
  }
}

export { findOne }
export type { BaseFindOptions as FindOneOptions }
