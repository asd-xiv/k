import type { Knex } from "knex"

import { toRuntimeModels } from "./context.ts"
import type { Context, KnexInstance } from "./context.ts"
import { bindCount } from "./count/count.ts"
import type { CountFn } from "./count/count.ts"
import { bindExists } from "./count/exists.ts"
import type { ExistsFn } from "./count/exists.ts"
import { bindCreateMany } from "./create/create-many.ts"
import type { CreateManyFn } from "./create/create-many.ts"
import { bindCreate } from "./create/create.ts"
import type { CreateFn } from "./create/create.ts"
import { bindDeleteMany } from "./delete/delete-many.ts"
import type { DeleteManyFn } from "./delete/delete-many.ts"
import { bindDeleteOne } from "./delete/delete-one.ts"
import type { DeleteOneFn } from "./delete/delete-one.ts"
import { getDialect } from "./dialects/get-dialect.ts"
import { bindFindMany } from "./find/find-many.ts"
import type { FindManyFn } from "./find/find-many.ts"
import { bindFindOne } from "./find/find-one.ts"
import type { FindOneFn } from "./find/find-one.ts"
import { bindGetOne } from "./find/get-one.ts"
import type { GetOneFn } from "./find/get-one.ts"
import { bindInclude } from "./find/include.ts"
import type { IncludeFn } from "./find/include.ts"
import type { Models, NoKeys } from "./types.ts"
import { bindUpdateMany } from "./update/update-many.ts"
import type { UpdateManyFn } from "./update/update-many.ts"
import { bindUpdateOne } from "./update/update-one.ts"
import type { UpdateOneFn } from "./update/update-one.ts"

/** The functions `buildK` binds to a knex instance and the models */
type KInstance<M extends Models> = Readonly<{
  /** The knex instance, or the transaction inside `k.transaction` */
  db: Knex

  /** Read rows, each with its includes */
  findMany: FindManyFn<M>

  /** Read the first row, or `undefined` */
  findOne: FindOneFn<M>

  /** Read the first row, or throw `KNotFoundError` */
  getOne: GetOneFn<M>

  /** Read the relations of rows that any query read */
  include: IncludeFn<M>

  /** Count the rows that match */
  count: CountFn<M>

  /** Check that a row matches */
  exists: ExistsFn<M>

  /** Insert a row, and return it */
  create: CreateFn

  /** Insert rows, and return them */
  createMany: CreateManyFn

  /** Update a row by its primary key, and return it */
  updateOne: UpdateOneFn<M>

  /** Update the rows that match, and return them */
  updateMany: UpdateManyFn<M>

  /** Delete a row by its primary key */
  deleteOne: DeleteOneFn<M>

  /** Delete the rows that match, and return their count */
  deleteMany: DeleteManyFn<M>

  /**
   * Run a callback in a transaction, with a `k` bound to it. The transaction
   * commits when the callback resolves, and rolls back when it throws. A
   * `k.transaction` inside one runs in a savepoint
   */
  // With `C extends …`, TypeScript types the callback's `k` once. With
  // `<V>(callback: (k: KInstance<M>) => Promise<V>)`, it builds the type of
  // `KInstance` again for each call. That costs eg. 11,000 more type
  // instantiations, and makes the editor lag
  transaction: <C extends (k: KInstance<M>) => Promise<unknown>>(
    callback: C
  ) => ReturnType<C>
}>

/**
 * Bind k's functions to a knex instance and the models of its tables. Each
 * function takes a table name, and types its options and its result from
 * knex's `Tables`
 *
 * Written inside the `buildK` call, `knex()` costs the type checker ~27,000
 * type instantiations
 *
 * @throws {KValidationError} On a model k cannot read, eg. a relation without
 *   `on`
 *
 * @example
 * import knex from "knex"
 * import { buildK } from "@asd14/k"
 *
 * const db = knex({ client: "pg", connection: process.env.DATABASE_URL })
 *
 * const k = buildK({
 *   db,
 *   models: {
 *     todos: { relations: { comments: { many: "comments", on: ["id", "todo_id"] } } },
 *   },
 * })
 *
 * await k.findMany("todos", {
 *   fields: ["id", "title"],
 *   limit: 10,
 *   include: { comments: { fields: ["body"], limit: 3 } },
 * })
 * // => [{ id: 1, title: "Buy milk", comments: [{ body: "Oat milk" }] }]
 */
const buildK = <const M extends Models = NoKeys>({
  db,
  models,
}: {
  /** The knex instance k reads and writes through */
  db: KnexInstance

  /**
   * The model of each table with relations, transforms or a primary key other
   * than `id`, by the table's name
   *
   * @default {}
   */
  models?: M
}): KInstance<M> => {
  const dialect = getDialect(db.client)
  const context: Context = {
    db,
    dialect,
    models: toRuntimeModels({ dialect, models }),
  }

  return {
    db: context.db,
    findMany: bindFindMany<M>(context),
    findOne: bindFindOne<M>(context),
    getOne: bindGetOne<M>(context),
    include: bindInclude<M>(context),
    count: bindCount<M>(context),
    exists: bindExists<M>(context),
    create: bindCreate(context),
    createMany: bindCreateMany(context),
    updateOne: bindUpdateOne<M>(context),
    updateMany: bindUpdateMany<M>(context),
    deleteOne: bindDeleteOne<M>(context),
    deleteMany: bindDeleteMany<M>(context),
    // knex resolves to the value the callback resolves to, which TypeScript
    // cannot follow
    transaction: <C extends (k: KInstance<M>) => Promise<unknown>>(
      callback: C
    ) =>
      context.db.transaction(trx =>
        callback(buildK<M>({ models, db: trx }))
      ) as ReturnType<C>,
  }
}

type KFactory = typeof buildK

export { buildK }
export type { KFactory, KInstance }
