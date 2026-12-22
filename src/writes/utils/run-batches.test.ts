import { deepStrictEqual, rejects } from "node:assert"
import { afterEach, beforeEach, describe, test } from "node:test"

import type { Knex } from "knex"

import { runBatches } from "./run-batches.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import { KValidationError } from "#self/k-error.ts"
import { queryRows } from "#self/utils/query-rows.ts"

const CALL = { fn: "createMany" }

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
  test("given [no batchSize] should [write every item in one call]", async () => {
    const calls: unknown[] = []
    const results = await runBatches(
      db,
      ["a", "b", "c"],
      CALL,
      (trx, batch) => {
        calls.push(batch)

        return insertUsers(trx, batch)
      }
    )

    deepStrictEqual(calls, [["a", "b", "c"]])
    deepStrictEqual(results, [["a", "b", "c"]])
  })

  test("given [a batchSize] should [write each batch in turn, pass each result to onBatchComplete, and return them]", async () => {
    const completed: unknown[] = []

    deepStrictEqual(
      await runBatches(
        db,
        ["a", "b", "c"],
        {
          ...CALL,
          batchSize: 2,
          onBatchComplete: result => completed.push(result),
        },
        insertUsers
      ),
      [["a", "b"], ["c"]]
    )
    deepStrictEqual(completed, [["a", "b"], ["c"]])
  })

  test("given [a failed batch, without onBatchError] should [undo every batch and throw the database error]", async () => {
    await rejects(
      runBatches(db, ["a", "b", "a"], { ...CALL, batchSize: 2 }, insertUsers),
      (error: unknown) => !(error instanceof KValidationError)
    )

    deepStrictEqual(await findNames(), [])
  })

  test("given [a failed batch, with onBatchError] should [undo only that batch, pass it the error and the batch, and complete the others]", async () => {
    const completed: unknown[] = []
    const failed: unknown[] = []
    const results = await runBatches(
      db,
      ["a", "a", "c"],
      {
        ...CALL,
        batchSize: 1,
        onBatchComplete: result => completed.push(result),
        onBatchError: (error, batch) =>
          failed.push([error instanceof Error, batch]),
      },
      insertUsers
    )

    deepStrictEqual(results, [["a"], ["c"]])
    deepStrictEqual(completed, [["a"], ["c"]])
    deepStrictEqual(failed, [[true, ["a"]]])
    deepStrictEqual(await findNames(), ["a", "c"])
  })

  test("given [onBatchError that rethrows] should [stop, and keep the batches before]", async () => {
    await rejects(
      runBatches(
        db,
        ["a", "a", "c"],
        {
          ...CALL,
          batchSize: 1,
          onBatchError: error => {
            throw error
          },
        },
        insertUsers
      )
    )

    deepStrictEqual(await findNames(), ["a"])
  })

  test("given [onBatchError, inside a transaction] should [undo the failed batch in a savepoint]", async () => {
    await db.transaction(async trx => {
      await runBatches(
        trx,
        ["a", "a", "c"],
        { ...CALL, batchSize: 1, onBatchError: () => undefined },
        insertUsers
      )
    })

    deepStrictEqual(await findNames(), ["a", "c"])
  })
})

describe("writes/utils/run-batches :: runBatches :: edge", () => {
  test("given [no items] should [not call the write]", async () => {
    const calls: unknown[] = []

    deepStrictEqual(
      await runBatches(db, [], { ...CALL, batchSize: 2 }, (_trx, batch) => {
        calls.push(batch)

        return Promise.resolve(batch)
      }),
      []
    )
    deepStrictEqual(calls, [])
  })
})

describe("writes/utils/run-batches :: runBatches :: invalid", () => {
  test("given [a batchSize that is not a positive integer] should [throw a KValidationError naming the function and the batchSize]", async () => {
    for (const batchSize of [0, -1, 1.5, Number.NaN]) {
      await rejects(
        runBatches(db, ["a"], { ...CALL, batchSize }, insertUsers),
        {
          name: "KValidationError",
          message: `@asd14/k/createMany: the batchSize must be a positive integer, got ${String(batchSize)}`,
        }
      )
    }
  })
})
