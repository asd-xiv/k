import type { Knex } from "knex"

import { count } from "./count/count.ts"
import { exists } from "./count/exists.ts"
import { createMany } from "./create/create-many.ts"
import { create } from "./create/create.ts"
import { deleteMany } from "./delete/delete-many.ts"
import { deleteOne } from "./delete/delete-one.ts"
import { findMany } from "./find/find-many.ts"
import { findOne } from "./find/find-one.ts"
import { getOne } from "./find/get-one.ts"
import { updateMany } from "./update/update-many.ts"
import { updateOne } from "./update/update-one.ts"

type KConfig = {
  db: Knex
  defaultBatchSize?: number
}

/** The return type of `buildK` — a bag of database functions bound to a Knex instance */
type K = ReturnType<typeof buildK>

/**
 * Build a set of database functions bound to a Knex instance.
 *
 * @example
 * ```ts
 * import knex from "knex"
 * import { buildK } from "@asd14/k"
 *
 * const db = knex({ client: "pg", connection: "..." })
 * const k = buildK({ db })
 *
 * const users = await k.findMany(usersModel, {
 *   fields: ["id", "name"],
 *   where: { role: "admin" },
 * })
 * ```
 */
const buildK = (config: KConfig) => ({
  findMany: findMany(config),
  findOne: findOne(config),
  getOne: getOne(config),
  create: create(config),
  createMany: createMany(config),
  updateOne: updateOne(config),
  updateMany: updateMany(config),
  deleteOne: deleteOne(config),
  deleteMany: deleteMany(config),
  count: count(config),
  exists: exists(config),
})

export { buildK }
export type { K, KConfig }
