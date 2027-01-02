import { deepStrictEqual, throws } from "node:assert"
import { after, describe, test } from "node:test"

import buildKnex from "knex"

import { getBeginStatement } from "./get-begin-statement.ts"
import KNEX_CONFIG from "#example/db/knexfile.js"
import { getDialect } from "#self/dialects/index.ts"

// An in-memory SQLite in the Postgres run too: only the test inside a
// transaction sends a query, and it needs a dialect with behaviors
const db = buildKnex(KNEX_CONFIG)
const sqlite3 = getDialect("sqlite3")

after(() => db.destroy())

describe("utils/get-begin-statement :: getBeginStatement :: valid", () => {
  test("given [each behavior of SQLite] should [return its statement]", () => {
    deepStrictEqual(
      ["deferred", "immediate", "exclusive"].map(behavior =>
        getBeginStatement({ db, dialect: sqlite3 }, behavior)
      ),
      ["BEGIN DEFERRED;", "BEGIN IMMEDIATE;", "BEGIN EXCLUSIVE;"]
    )
  })
})

describe("utils/get-begin-statement :: getBeginStatement :: invalid", () => {
  test("given [a behavior on a database without behaviors] should [throw a KValidationError naming the database]", () => {
    throws(
      () =>
        getBeginStatement(
          { db, dialect: getDialect("postgresql") },
          "immediate"
        ),
      {
        name: "KValidationError",
        message:
          "@asd14/k/transaction: behavior is SQLite only, got it on 'postgresql'",
      }
    )
  })

  test("given [a behavior the database does not have] should [throw a KValidationError naming the ones it has, and the one it got]", () => {
    for (const [behavior, shown] of [
      ["immediat", "'immediat'"],
      ["toString", "'toString'"],
      [1, "Number"],
    ] as const) {
      throws(() => getBeginStatement({ db, dialect: sqlite3 }, behavior), {
        name: "KValidationError",
        message: `@asd14/k/transaction: behavior must be 'deferred' or 'immediate' or 'exclusive', got ${shown}`,
      })
    }
  })

  test("given [a behavior inside a transaction] should [throw a KValidationError naming the savepoint]", async () => {
    const trx = await db.transaction()

    try {
      throws(
        () => getBeginStatement({ db: trx, dialect: sqlite3 }, "immediate"),
        {
          name: "KValidationError",
          message:
            "@asd14/k/transaction: behavior begins a transaction, so a transaction inside one cannot take it: knex runs it in a savepoint",
        }
      )
    } finally {
      await trx.rollback()
    }
  })
})
