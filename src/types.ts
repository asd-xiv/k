import type { PlainObject } from "@asd14/m/types"

// ─── Relation types ──────────────────────────────────────────────────

/** Direct FK resolving to one record. path = [sourceKey, targetKey] */
type HasOneRelation<
  TSource extends PlainObject,
  TTarget extends PlainObject,
> = {
  readonly table: string
  readonly path: readonly [
    Extract<keyof TSource, string>,
    Extract<keyof TTarget, string>,
  ]
}

/**
 * Direct FK (array) or M:N via junction (array).
 *
 * `TValue` is either:
 * - `PlainObject`           — direct 1:N, path = [sourceKey, targetKey]
 * - `[Target, Junction]`   — M:N via junction, path = [sourceKey, junctionSrcCol, junctionTgtCol, targetKey]
 */
type HasManyRelation<
  TSource extends PlainObject,
  TValue extends PlainObject | [PlainObject, PlainObject],
> = TValue extends [
  infer TTarget extends PlainObject,
  infer TJunction extends PlainObject,
]
  ? {
      readonly table: string
      readonly via: string
      readonly path: readonly [
        Extract<keyof TSource, string>,
        Extract<keyof TJunction, string>,
        Extract<keyof TJunction, string>,
        Extract<keyof TTarget, string>,
      ]
    }
  : TValue extends PlainObject
    ? {
        readonly table: string
        readonly via?: undefined
        readonly path: readonly [
          Extract<keyof TSource, string>,
          Extract<keyof TValue, string>,
        ]
      }
    : never

// ─── Model ───────────────────────────────────────────────────────────

/**
 * Database model definition.
 *
 * - `THasOne` — map of alias → target entity for belongs-to / has-one relations
 * - `THasMany` — map of alias → target entity (or `[target, junction]` for M:N)
 *
 * Entity types live in the generics → no registry needed at query time.
 *
 * @example
 * ```ts
 * const conversationsModel: Model<
 *   Conversation,
 *   Record<never, never>,
 *   { participants: [User, ConversationParticipant]; messages: Message }
 * > = {
 *   table: "conversations",
 *   hasMany: {
 *     participants: {
 *       table: "users",
 *       via: "conversation_participants",
 *       path: ["id", "conversation_id", "user_id", "id"],
 *     },
 *     messages: { table: "messages", path: ["id", "conversation_id"] },
 *   },
 * }
 * ```
 */
type Model<
  T extends PlainObject = PlainObject,
  THasOne extends Record<string, PlainObject> = Record<never, PlainObject>,
  THasMany extends Record<string, PlainObject | [PlainObject, PlainObject]> =
    Record<never, PlainObject>,
> = {
  readonly table: string
  readonly fields: readonly Extract<keyof T, string>[]
  readonly hasOne?: {
    readonly [K in keyof THasOne]: HasOneRelation<T, THasOne[K]>
  }
  readonly hasMany?: {
    readonly [K in keyof THasMany]: HasManyRelation<T, THasMany[K]>
  }
}

/** Extract the entity type `T` from a `Model<T, ...>` */

type ModelDBShape<M> = M extends Model<infer T, any, any> ? T : never

/**
 * Extract the hasOne map from a model.
 * Normalizes `never` (empty shorthand) to `Record<never, PlainObject>` so
 * `keyof HO = never` rather than the unsafe `keyof never = string | number | symbol`.
 */

type ModelHasOne<M> =
  M extends Model<any, infer HO, any>
    ? [HO] extends [never]
      ? Record<never, PlainObject>
      : HO
    : never

/**
 * Extract the hasMany map from a model.
 * Same `never` normalization as `ModelHasOne`.
 */

type ModelHasMany<M> =
  M extends Model<any, any, infer HM>
    ? [HM] extends [never]
      ? Record<never, PlainObject | [PlainObject, PlainObject]>
      : HM
    : never

// ─── Include result types ─────────────────────────────────────────────

/** Extract fields from a field-array or a QueryInclude */
type IncludeFields<IV> = IV extends readonly (infer F)[]
  ? F
  : IV extends { readonly fields: readonly (infer F)[] }
    ? F
    : never

/**
 * Extract the actual target entity from a hasMany value.
 * - `[Target, Junction]` → `Target`
 * - `Target`             → `Target`
 */
type HasManyEntity<V> = V extends [infer T extends PlainObject, PlainObject]
  ? T
  : V extends PlainObject
    ? V
    : never

/**
 * Maps include aliases to their resolved types.
 *
 * - alias in `HO` (hasOne)  → `Pick<HO[alias], Fields>`
 * - alias in `HM` (hasMany) → `Pick<HasManyEntity<HM[alias]>, Fields>[]`
 *
 * Uses `Extract` (not nested conditional) so TypeScript resolves the type eagerly
 * for concrete HO/HM/I rather than deferring it.
 */
type IncludesResult<
  HO extends Record<string, PlainObject>,
  HM extends Record<string, PlainObject | [PlainObject, PlainObject]>,
  I,
> = {
  [K in keyof I & string]: K extends keyof HO
    ? Pick<HO[K], Extract<IncludeFields<I[K]>, keyof HO[K]>>
    : K extends keyof HM
      ? Pick<
          HasManyEntity<HM[K]>,
          Extract<IncludeFields<I[K]>, keyof HasManyEntity<HM[K]>>
        >[]
      : never
}

/**
 * Return type for find operations.
 *
 * - No includes → `Pick<T, F>`
 * - With includes → `Pick<T, F> & IncludesResult<HO, HM, I>`
 */
type FindResult<
  T,
  HO extends Record<string, PlainObject>,
  HM extends Record<string, PlainObject | [PlainObject, PlainObject]>,
  F extends keyof T,
  I,
> = [I] extends [never] ? Pick<T, F> : Pick<T, F> & IncludesResult<HO, HM, I>

// ─── Where clause types ───────────────────────────────────────────────

/** Comparison operators for where clauses */
type WhereOperator<T> = {
  gt?: T
  gte?: T
  lt?: T
  lte?: T
}

/** Where clause value — scalar (equality), array (`IN`), or operator object */
type WhereValue<T> = T | T[] | WhereOperator<T>

/**
 * Where clause — equality, `whereIn`, and comparison operators.
 * Dotted keys (`"relation.field"`) trigger correlated `WHERE EXISTS` subqueries.
 */
type WhereClause<T> = {
  [K in keyof T]?: WhereValue<T[K]>
} & {
  [K: `${string}.${string}`]: WhereValue<unknown>
}

export type {
  Model,
  ModelDBShape,
  ModelHasOne,
  ModelHasMany,
  HasOneRelation,
  HasManyRelation,
  HasManyEntity,
  IncludesResult,
  FindResult,
  WhereOperator,
  WhereValue,
  WhereClause,
}
