import { deepStrictEqual, rejects } from "node:assert"
import { afterEach, beforeEach, describe, test } from "node:test"

import type { Knex } from "knex"

import { queryRows } from "./query-rows.ts"
import { writeMatching } from "./write-matching.ts"
import { buildTestContext } from "#self/_test-utils/setup.ts"
import type { Context } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"

let context: Context

beforeEach(async () => {
  context = await buildTestContext()
})

afterEach(() => context.db.destroy())

const WHERE = { todo_id: [1, 4] }

const findIds = async (query: Knex.QueryBuilder) => {
  const rows = await queryRows(
    query.clone().select("comments.id").orderBy("comments.id")
  )

  return rows.map(row => row["id"])
}

describe("utils/write-matching :: writeMatching :: valid", () => {
  test("given [no batchSize] should [run the write once, on the query of every row that matches]", async () => {
    deepStrictEqual(
      await writeMatching(
        context,
        "comments",
        { fn: "updateMany", where: WHERE },
        findIds
      ),
      [[1, 2, 3, 5, 6, 7]]
    )
  })

  test("given [a batchSize] should [run the write on the query of each batch, in id order]", async () => {
    deepStrictEqual(
      await writeMatching(
        context,
        "comments",
        { fn: "updateMany", where: WHERE, batchSize: 4 },
        findIds
      ),
      [
        [1, 2, 3, 5],
        [6, 7],
      ]
    )
  })

  test("given [a row of a later batch that stops matching] should [leave it out of that batch's query]", async () => {
    deepStrictEqual(
      await writeMatching(
        context,
        "comments",
        { fn: "updateMany", where: WHERE, batchSize: 4 },
        async query => {
          // Move comment 6 to todo 3, out of the where, on the batch's own
          // transaction
          await query
            .clone()
            .clearWhere()
            .where("comments.id", 6)
            .update({ todo_id: 3 })

          return findIds(query)
        }
      ),
      [[1, 2, 3, 5], [7]]
    )
  })

  test("given [a failed batch, with onBatchError] should [undo the write of that batch only]", async () => {
    let calls = 0

    await writeMatching(
      context,
      "comments",
      {
        fn: "updateMany",
        where: WHERE,
        batchSize: 4,
        onBatchError: () => undefined,
      },
      async query => {
        calls += 1
        await query.clone().update({ body: "Edited" })

        if (calls === 1) throw new Error("The first batch fails")
      }
    )

    deepStrictEqual(
      await context.db("comments").where("body", "Edited").pluck("id"),
      [6, 7]
    )
  })
})

describe("utils/write-matching :: writeMatching :: invalid", () => {
  test("given [an empty where] should [throw a KValidationError, and not run the write]", async () => {
    let calls = 0

    await rejects(
      writeMatching(
        context,
        "comments",
        { fn: "deleteMany", where: {} },
        () => {
          calls += 1

          return Promise.resolve()
        }
      ),
      KValidationError
    )
    deepStrictEqual(calls, 0)
  })
})
