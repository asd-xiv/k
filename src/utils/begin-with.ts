import type { Knex } from "knex"

import { KError } from "#self/k-error.ts"

// The part of knex's Transaction that `beginWith` calls. knex types the value
// of `db.transaction(callback)` as a Promise, though it is the Transaction
// itself
type KnexTransaction = {
  query: (connection: unknown, sql: string) => Promise<unknown>
}

/**
 * Run a callback in a knex transaction that begins with a statement other than
 * knex's own, eg. SQLite's `BEGIN IMMEDIATE;`, where knex always sends
 * `BEGIN;`. When the statement fails, eg. past the busy timeout, it rejects
 * with the statement's error, and never calls the callback
 *
 * knex has no option for it, so `beginWith` replaces the private `begin` of the
 * one Transaction that `db.transaction` returns, before knex acquires a
 * connection. k owns this, because `k.transaction` hides that Transaction from
 * the caller. Remove it once knex's transaction config takes a begin statement
 *
 * @throws {KError} When knex begins the transaction without calling the `begin`
 *   that k replaces, eg. after a knex update renames it. knex then rolls the
 *   transaction back
 */
const beginWith = (
  db: Knex,
  statement: string,
  callback: (trx: Knex.Transaction) => Promise<unknown>
): Promise<unknown> => {
  let hasBegun = false

  const transaction = db.transaction(async trx => {
    if (!hasBegun) {
      throw new KError(
        `@asd14/k/transaction: knex began the transaction without '${statement}', because this version of knex does not call the begin that k replaces`
      )
    }

    // knex calls the callback even when the statement fails, after it rejects
    // the transaction with the statement's error
    if (trx.isCompleted()) return undefined

    return callback(trx)
  })

  return Object.defineProperty(transaction, "begin", {
    value(this: KnexTransaction, connection: unknown) {
      hasBegun = true

      return this.query(connection, statement)
    },
  })
}

export { beginWith }
