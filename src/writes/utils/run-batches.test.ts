import { deepStrictEqual, rejects } from "node:assert"
import { afterEach, beforeEach, describe, test } from "node:test"

import type { Knex } from "knex"

import { runBatches } from "./run-batches.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import { KError } from "#self/k-error.ts"
import { queryRows } from "#self/utils/query-rows.ts"

const CALL = { fn: "createMany", table: "users" }

let db: Knex

beforeEach(async () => {
  ;({ db } = await buildTestK({ isSeeded: false }))
})

afterEach(() => db.destroy())

// A name the table has breaks the UNIQUE of `users.email`
const insertUsers = async (trx: Knex, names: string[]) => {
  const rows = await queryRows(
    trx("users")
      .insert(names.map(name => ({ name, email: `${name}@example.com` })))
      .returning("name"),
    CALL
  )

  return rows.map(row => row["name"])
}

const findNames = async () => {
  const rows = await queryRows(db("users").select("name").orderBy("id"), CALL)

  return rows.map(row => row["name"])
}

describe("writes/utils/run-batches :: runBatches :: valid", () => {
  test("given [no batch] should [write every item in one call]", async () => {
    const calls: unknown[] = []
    const results = await runBatches(
      db,
      ["a", "b", "c"],
      CALL,
      (trx, items) => {
        calls.push(items)

        return insertUsers(trx, items)
      }
    )

    deepStrictEqual(calls, [["a", "b", "c"]])
    deepStrictEqual(results, [["a", "b", "c"]])
  })

  test("given [a size] should [write each batch in turn, pass each result to onComplete, and return them]", async () => {
    const completed: unknown[] = []

    deepStrictEqual(
      await runBatches(
        db,
        ["a", "b", "c"],
        {
          ...CALL,
          batch: {
            size: 2,
            onComplete: result => completed.push(result),
          },
        },
        insertUsers
      ),
      [["a", "b"], ["c"]]
    )
    deepStrictEqual(completed, [["a", "b"], ["c"]])
  })

  test("given [a failed batch, without onError] should [throw the database error, and keep the batches before]", async () => {
    await rejects(
      runBatches(
        db,
        ["a", "a", "c"],
        { ...CALL, batch: { size: 1 } },
        insertUsers
      ),
      (error: unknown) =>
        error instanceof Error && "code" in error && !(error instanceof KError)
    )

    deepStrictEqual(await findNames(), ["a"])
  })

  test("given [a failed batch, without onError, inside a transaction] should [undo the transaction]", async () => {
    await rejects(
      db.transaction(trx =>
        runBatches(
          trx,
          ["a", "a", "c"],
          { ...CALL, batch: { size: 1 } },
          insertUsers
        )
      )
    )

    deepStrictEqual(await findNames(), [])
  })

  test("given [a failed batch, with onError] should [undo only that batch, pass it to onError, and complete the others]", async () => {
    const completed: unknown[] = []
    const failed: unknown[] = []
    const results = await runBatches(
      db,
      ["a", "a", "c"],
      {
        ...CALL,
        batch: {
          size: 1,
          onComplete: result => completed.push(result),
          onError: (error, items) =>
            failed.push([error instanceof Error, items]),
        },
      },
      insertUsers
    )

    deepStrictEqual(results, [["a"], ["c"]])
    deepStrictEqual(completed, [["a"], ["c"]])
    deepStrictEqual(failed, [[true, ["a"]]])
    deepStrictEqual(await findNames(), ["a", "c"])
  })

  test("given [a failed batch, with onError, inside a transaction] should [undo only that batch, in a savepoint]", async () => {
    await db.transaction(async trx => {
      await runBatches(
        trx,
        ["a", "a", "c"],
        {
          ...CALL,
          batch: {
            size: 1,
            onError: () => undefined,
          },
        },
        insertUsers
      )
    })

    deepStrictEqual(await findNames(), ["a", "c"])
  })

  test("given [an async onError that throws] should [stop, and keep the batches before]", async () => {
    await rejects(
      runBatches(
        db,
        ["a", "a", "c"],
        {
          ...CALL,
          batch: {
            size: 1,
            onError: async () => {
              await Promise.resolve()

              throw new Error("Stop")
            },
          },
        },
        insertUsers
      ),
      { message: "Stop" }
    )

    deepStrictEqual(await findNames(), ["a"])
  })

  test("given [an async onComplete that throws] should [stop, keep the finished batches, and not call onError]", async () => {
    const failed: unknown[] = []

    await rejects(
      runBatches(
        db,
        ["a", "b"],
        {
          ...CALL,
          batch: {
            size: 1,
            onComplete: async () => {
              await Promise.resolve()

              throw new Error("Stop")
            },
            onError: (_error, items) => failed.push(items),
          },
        },
        insertUsers
      ),
      { message: "Stop" }
    )

    deepStrictEqual(failed, [])
    deepStrictEqual(await findNames(), ["a"])
  })
})

describe("writes/utils/run-batches :: runBatches :: edge", () => {
  test("given [no items] should [not call the write]", async () => {
    const calls: unknown[] = []

    deepStrictEqual(
      await runBatches(
        db,
        [],
        { ...CALL, batch: { size: 2 } },
        (_trx, items) => {
          calls.push(items)

          return Promise.resolve(items)
        }
      ),
      []
    )
    deepStrictEqual(calls, [])
  })
})

describe("writes/utils/run-batches :: runBatches :: invalid", () => {
  test("given [a size that is not a positive integer] should [throw a KValidationError naming the function and the size]", async () => {
    for (const size of [0, -1, 1.5, Number.NaN]) {
      await rejects(
        runBatches(db, ["a"], { ...CALL, batch: { size } }, insertUsers),
        {
          name: "KValidationError",
          message: `@asd14/k/createMany: 'batch.size' must be a positive integer, got ${String(size)}`,
        }
      )
    }
  })
})
