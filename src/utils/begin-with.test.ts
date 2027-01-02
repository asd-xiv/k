import { deepStrictEqual, rejects, strictEqual } from "node:assert"
import { after, describe, test } from "node:test"

import { beginWith } from "./begin-with.ts"
import { buildKnex } from "#self/_test-utils/setup.ts"

// The database of the run: SQLite, or the Postgres of `K_TEST_DB_URL`
const db = buildKnex()

after(() => db.destroy())

describe("utils/begin-with :: beginWith :: valid", () => {
  test("given [a statement] should [begin that transaction with it, and the next one with knex's BEGIN]", async () => {
    const statements: string[] = []
    const listener = ({ sql }: { sql: string }) => {
      if (/^BEGIN\b/i.test(sql)) statements.push(sql)
    }

    db.on("query", listener)
    try {
      strictEqual(
        await beginWith(db, "BEGIN TRANSACTION;", () =>
          Promise.resolve("done")
        ),
        "done"
      )
      await db.transaction(() => Promise.resolve())
    } finally {
      db.off("query", listener)
    }

    deepStrictEqual(statements, ["BEGIN TRANSACTION;", "BEGIN;"])
  })
})

describe("utils/begin-with :: beginWith :: invalid", () => {
  test("given [a statement that fails] should [reject with its error, and never call the callback]", async () => {
    let isCalled = false

    await rejects(
      beginWith(db, "BEGIN NONSENSE;", () => {
        isCalled = true
        return Promise.resolve()
      }),
      { message: /^BEGIN NONSENSE; - / }
    )
    strictEqual(isCalled, false)
  })

  test("given [a knex that begins without calling begin] should [reject with a KError, and never call the callback]", async () => {
    // A knex whose Transaction calls the callback without calling `begin`
    const db = {
      transaction: (callback: (trx: object) => Promise<unknown>) =>
        callback({}),
    }
    let isCalled = false

    await rejects(
      beginWith(db as never, "BEGIN IMMEDIATE;", () => {
        isCalled = true
        return Promise.resolve()
      }),
      {
        name: "KError",
        message:
          "@asd14/k/transaction: knex began the transaction without 'BEGIN IMMEDIATE;', because this version of knex does not call the begin that k replaces",
      }
    )
    strictEqual(isCalled, false)
  })
})
