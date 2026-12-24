import { deepStrictEqual, rejects } from "node:assert"
import { afterEach, beforeEach, describe, test } from "node:test"

import type { Knex } from "knex"

import { writeMatching } from "./write-matching.ts"
import { buildTestContext, findQueryContexts } from "#self/_test-utils/setup.ts"
import type { Context } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"
import { queryRows } from "#self/utils/query-rows.ts"

let context: Context

beforeEach(async () => {
  context = await buildTestContext()
})

afterEach(() => context.db.destroy())

const WHERE = { todo_id: [1, 4] }
const BATCH = { size: 4 }

const findIds = async (query: Knex.QueryBuilder) => {
  const rows = await queryRows(
    query.clone().select("comments.id").orderBy("comments.id"),
    { fn: "updateMany" }
  )

  return rows.map(row => row["id"])
}

describe("writes/utils/write-matching :: writeMatching :: valid", () => {
  test("given [no batch] should [run the write once, on the query of every row that matches]", async () => {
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

  test("given [a batch] should [run the write on the query of each batch, in id order]", async () => {
    deepStrictEqual(
      await writeMatching(
        context,
        "comments",
        { fn: "updateMany", where: WHERE, batch: BATCH },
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
        { fn: "updateMany", where: WHERE, batch: BATCH },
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

  test("given [a failed batch, with onError] should [pass it the ids of that batch, and run the next one]", async () => {
    const failed: unknown[] = []
    let calls = 0

    deepStrictEqual(
      await writeMatching(
        context,
        "comments",
        {
          fn: "updateMany",
          where: WHERE,
          batch: { size: 4, onError: (_error, ids) => failed.push(ids) },
        },
        query => {
          calls += 1
          if (calls === 1) throw new Error("The first batch fails")

          return findIds(query)
        }
      ),
      [[6, 7]]
    )
    deepStrictEqual(failed, [[1, 2, 3, 5]])
  })

  test("given [a label and a batch] should [put the call in the query of the ids, and in the query of each batch]", async () => {
    const call = {
      fn: "updateMany",
      table: "comments",
      label: "comments/close",
    }

    deepStrictEqual(
      await findQueryContexts(context.db, () =>
        writeMatching(
          context,
          "comments",
          {
            fn: "updateMany",
            label: "comments/close",
            where: WHERE,
            batch: BATCH,
          },
          findIds
        )
      ),
      [call, call, call]
    )
  })
})

describe("writes/utils/write-matching :: writeMatching :: invalid", () => {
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
