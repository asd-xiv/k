import { deepStrictEqual, throws } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { Knex } from "knex"

import { limitPerGroup } from "./limit-per-group.ts"
import type { Sort } from "./limit-per-group.ts"
import { queryRows } from "./query-rows.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"

const CALL = { fn: "findMany" }

let db: Knex

before(async () => {
  ;({ db } = await buildTestK())
})

after(() => db.destroy())

const findRanked = async (options: {
  orderBy: Sort[]
  limit: number
  offset: number
}) => {
  const query = db("comments").select("id", "todo_id")
  const rows = await queryRows(
    limitPerGroup(db, query, {
      fn: "findMany",
      groupBy: "comments.todo_id",
      ...options,
    }),
    CALL
  )

  // The rows come in rank order. Within a rank, the order of the groups is
  // up to the database
  return rows
    .map(row => [
      Number(row["todo_id"]),
      Number(row["id"]),
      Number(row["k_rank"]),
    ])
    .toSorted(([groupA = 0, , rankA = 0], [groupB = 0, , rankB = 0]) =>
      rankA === rankB ? groupA - groupB : rankA - rankB
    )
}

describe("utils/limit-per-group :: limitPerGroup :: valid", () => {
  test("given [a limit] should [keep the first rows of each group, ranked from 1]", async () => {
    deepStrictEqual(
      await findRanked({
        orderBy: [{ column: "comments.created_at", order: "desc" }],
        limit: 2,
        offset: 0,
      }),
      [
        [1, 3, 1],
        [3, 4, 1],
        [4, 7, 1],
        [1, 2, 2],
        [4, 6, 2],
      ]
    )
  })

  test("given [an offset] should [skip the first rows of each group]", async () => {
    deepStrictEqual(
      await findRanked({
        orderBy: [{ column: "comments.id", order: "asc" }],
        limit: 1,
        offset: 1,
      }),
      [
        [1, 2, 2],
        [4, 6, 2],
      ]
    )
  })

  test("given [several sorts] should [rank by each in order]", async () => {
    deepStrictEqual(
      await findRanked({
        orderBy: [
          { column: "comments.status", order: "desc" },
          { column: "comments.id", order: "desc" },
        ],
        limit: 1,
        offset: 0,
      }),
      [
        [1, 3, 1],
        [3, 4, 1],
        [4, 7, 1],
      ]
    )
  })

  test("given [rows of several groups] should [return them in rank order]", async () => {
    const rows = await queryRows(
      limitPerGroup(db, db("comments").select("id"), {
        fn: "findMany",
        groupBy: "comments.todo_id",
        orderBy: [{ column: "comments.id", order: "asc" }],
        limit: Infinity,
        offset: 0,
      }),
      CALL
    )
    const ranks = rows.map(row => Number(row["k_rank"]))

    deepStrictEqual(
      ranks,
      ranks.toSorted((a, b) => a - b)
    )
  })
})

describe("utils/limit-per-group :: limitPerGroup :: edge", () => {
  test("given [a limit of Infinity] should [keep every row after the offset]", async () => {
    const rows = await findRanked({
      orderBy: [{ column: "comments.id", order: "asc" }],
      limit: Infinity,
      offset: 1,
    })

    deepStrictEqual(rows, [
      [1, 2, 2],
      [4, 6, 2],
      [1, 3, 3],
      [4, 7, 3],
    ])
  })
})

describe("utils/limit-per-group :: limitPerGroup :: invalid", () => {
  test("given [a direction other than asc or desc] should [throw a KValidationError naming the function and the column]", () => {
    throws(
      () =>
        limitPerGroup(db, db("comments"), {
          fn: "findMany",
          groupBy: "comments.todo_id",
          orderBy: [
            {
              column: "comments.id",
              // @ts-expect-error A direction from outside the types
              order: "desc; drop table comments",
            },
          ],
          limit: 1,
          offset: 0,
        }),
      {
        name: "KValidationError",
        message:
          /^@asd14\/k\/findMany: 'comments\.id' in the orderBy .*got 'desc; drop table comments'$/,
      }
    )
  })
})
