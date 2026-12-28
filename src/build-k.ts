import { isFunction } from "@asd14/m/type-guard"
import knex from "knex"
import type { Knex } from "knex"

import { toRuntimeModels } from "./context.ts"
import type { Context, KnexInstance } from "./context.ts"
import { getDialect } from "./dialects/index.ts"
import { KValidationError } from "./k-error.ts"
import {
  buildCount,
  buildExists,
  buildFindMany,
  buildFindOne,
  buildGetOne,
  buildInclude,
} from "./reads/index.ts"
import type {
  CountFn,
  ExistsFn,
  FindManyFn,
  FindOneFn,
  GetOneFn,
  IncludeFn,
} from "./reads/index.ts"
import type { Models } from "./types.ts"
import { formatShape } from "./utils/format-shape.ts"
import { guardCommit } from "./utils/guard-commit.ts"
import {
  buildCreateMany,
  buildCreate,
  buildDeleteMany,
  buildDeleteOne,
  buildUpdateMany,
  buildUpdateOne,
} from "./writes/index.ts"
import type {
  CreateManyFn,
  CreateFn,
  DeleteManyFn,
  DeleteOneFn,
  UpdateManyFn,
  UpdateOneFn,
} from "./writes/index.ts"

/** The functions `buildK` binds to a knex instance and the models */
// Leave out a `Readonly<{ … }>` around the type: TypeScript then loses its name
// in the `.d.ts` files of an app that exports its `k`
type KInstance<M extends Models> = {
  /** The knex instance, or the transaction inside `k.transaction` */
  readonly db: Knex

  /** Read rows, each with its includes */
  readonly findMany: FindManyFn<M>

  /** Read the first row, or `undefined` */
  readonly findOne: FindOneFn<M>

  /** Read the first row, or throw `KNotFoundError` */
  readonly getOne: GetOneFn<M>

  /** Read the relations of rows that any query read */
  readonly include: IncludeFn<M>

  /** Count the rows that match */
  readonly count: CountFn<M>

  /** Check that a row matches */
  readonly exists: ExistsFn<M>

  /** Insert a row, and return it */
  readonly create: CreateFn<M>

  /** Insert rows, and return them */
  readonly createMany: CreateManyFn<M>

  /** Update a row by its primary key, and return it */
  readonly updateOne: UpdateOneFn<M>

  /** Update the rows that match, and return them */
  readonly updateMany: UpdateManyFn<M>

  /** Delete a row by its primary key */
  readonly deleteOne: DeleteOneFn<M>

  /** Delete the rows that match, and return their count */
  readonly deleteMany: DeleteManyFn<M>

  /**
   * Run a callback in a transaction, with a `k` bound to it. The transaction
   * commits when the callback resolves, and rolls back when it throws. A
   * `k.transaction` inside one runs in a savepoint
   *
   * @throws {KError} On Postgres, when the callback catches the error of a
   *   query and resolves. Run a query that can fail in a `k.transaction` inside
   *   this one
   */
  // With `C extends …`, TypeScript types the callback's `k` once. With
  // `<V>(callback: (k: KInstance<M>) => Promise<V>)`, it builds the type of
  // `KInstance` again for each call. That costs eg. 11,000 more type
  // instantiations, and makes the editor lag
  readonly transaction: <C extends (k: KInstance<M>) => Promise<unknown>>(
    callback: C
  ) => ReturnType<C>
}

/**
 * Bind k's functions to a knex instance and the models of its tables. Each
 * function takes a table name, and types its options and its result from
 * knex's `Tables`
 *
 * Written inside the `buildK` call, `knex()` costs the type checker ~27,000
 * type instantiations
 *
 * @throws {KValidationError} On a `db` that is not a knex instance of Postgres
 *   or SQLite, on a model k cannot read, eg. a relation without `on`, and on two
 *   models of one table
 *
 * @example
 * import knex from "knex"
 * import { buildK } from "@asd14/k"
 *
 * const db = knex({ client: "pg", connection: process.env.DATABASE_URL })
 *
 * const k = buildK({
 *   db,
 *   models: [
 *     {
 *       table: "todos",
 *       relations: { comments: { many: "comments", on: ["id", "todo_id"] } },
 *     },
 *   ],
 * })
 *
 * await k.findMany("todos", {
 *   fields: ["id", "title"],
 *   limit: 10,
 *   include: { comments: { fields: ["id", "body"], limit: 3 } },
 * })
 * // => [{ id: 1, title: "Buy milk", comments: [{ id: 1, body: "Oat milk" }] }]
 */
const buildK = <const M extends Models = readonly []>({
  db,
  models,
}: {
  /** The knex instance k reads and writes through */
  db: KnexInstance

  /**
   * The model of each table with relations, transforms or a primary key other
   * than `id`
   *
   * @default []
   */
  models?: M
}): KInstance<M> => {
  if (!isFunction(db) || !(db.client instanceof knex.Client)) {
    throw new KValidationError(
      `@asd14/k/buildK: db must be a knex instance, got ${formatShape(db)}`
    )
  }

  const dialect = getDialect(db.client.dialect)
  const context: Context = {
    db,
    dialect,
    models: toRuntimeModels({ dialect, models }),
  }

  return {
    db: context.db,
    findMany: buildFindMany<M>(context),
    findOne: buildFindOne<M>(context),
    getOne: buildGetOne<M>(context),
    include: buildInclude<M>(context),
    count: buildCount<M>(context),
    exists: buildExists<M>(context),
    create: buildCreate(context),
    createMany: buildCreateMany(context),
    updateOne: buildUpdateOne<M>(context),
    updateMany: buildUpdateMany<M>(context),
    deleteOne: buildDeleteOne<M>(context),
    deleteMany: buildDeleteMany<M>(context),
    // knex resolves to the value the callback resolves to, which TypeScript
    // cannot follow
    transaction: <C extends (k: KInstance<M>) => Promise<unknown>>(
      callback: C
    ) =>
      context.db.transaction(async trx => {
        let queryError: unknown

        trx.on("query-error", (error: unknown) => {
          queryError ??= error
        })

        const value = await callback(buildK<M>({ models, db: trx }))

        if (queryError !== undefined) await guardCommit(trx, queryError)

        return value
      }) as ReturnType<C>,
  }
}

type KFactory = typeof buildK

export { buildK }
export type { KFactory, KInstance }
