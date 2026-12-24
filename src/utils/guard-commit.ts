import type { Knex } from "knex"

import { KError } from "#self/k-error.ts"

/**
 * Throw when a transaction cannot commit. After a failed query, Postgres
 * refuses every other one, and turns the commit into a rollback. knex does not
 * report it, so the transaction would resolve with nothing saved
 *
 * @throws {KError} With the error of the failed query as its `cause`
 */
const guardCommit = async (trx: Knex, queryError: unknown): Promise<void> => {
  try {
    await trx.raw("select 1")
  } catch {
    throw new KError(
      "@asd14/k/transaction: the database undid every write, because a query failed and the callback caught its error. Run a query that can fail in a transaction inside this one",
      { cause: queryError }
    )
  }
}

export { guardCommit }
