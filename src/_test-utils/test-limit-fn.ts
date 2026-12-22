import { deepStrictEqual, strictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { Knex } from "knex"

import { buildTestK } from "./setup.ts"
import type { LimitPerGroupFn } from "#self/utils/limit-per-group.types.ts"
import { queryRows } from "#self/utils/query-rows.ts"
import type { Sort } from "#self/utils/to-rank.ts"

const CALL = { fn: "findMany" }

/**
 * Test the promises every `LimitPerGroupFn` makes, under the name of one
 *
 * @example
 * testLimitFn("utils/limit-by-join :: limitByJoin", limitByJoin)
 */
const testLimitFn = (name: string, limitFn: LimitPerGroupFn) => {
  let db: Knex

  before(async () => {
    ;({ db } = await buildTestK())
  })

  after(() => db.destroy())

  const findRanked = async (options: {
    values?: number[]
    orderBy: Sort[]
    limit: number
    offset: number
  }) => {
    const query = db("comments").select("id", "todo_id")
    const rows = await queryRows(
      limitFn(db, query, {
        groupBy: "comments.todo_id",
        values: [1, 2, 4],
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

  describe(`${name} :: valid`, () => {
    test("given [a limit] should [keep the first rows of each group, ranked from 1]", async () => {
      deepStrictEqual(
        await findRanked({
          orderBy: [{ column: "comments.created_at", order: "desc" }],
          limit: 2,
          offset: 0,
        }),
        [
          [1, 3, 1],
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

    test("given [rows of several groups] should [return them in rank order]", async () => {
      const rows = await queryRows(
        limitFn(db, db("comments").select("id"), {
          groupBy: "comments.todo_id",
          values: [1, 2, 4],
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

  describe(`${name} :: edge`, () => {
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

    test("given [a limit of 0] should [keep no rows]", async () => {
      deepStrictEqual(
        await findRanked({ orderBy: [], limit: 0, offset: 0 }),
        []
      )
    })

    test("given [a value twice] should [return its rows once]", async () => {
      deepStrictEqual(
        await findRanked({
          values: [4, 4],
          orderBy: [{ column: "comments.id", order: "asc" }],
          limit: 1,
          offset: 0,
        }),
        [[4, 5, 1]]
      )
    })

    test("given [an empty orderBy] should [keep any rows of each group, each once]", async () => {
      const rows = await findRanked({ orderBy: [], limit: 2, offset: 0 })

      deepStrictEqual(
        rows.map(([group, , rank]) => [group, rank]),
        [
          [1, 1],
          [4, 1],
          [1, 2],
          [4, 2],
        ]
      )
      strictEqual(new Set(rows.map(([, id]) => id)).size, rows.length)
    })

    test("given [a text column to group by] should [match its values]", async () => {
      const rows = await queryRows(
        limitFn(db, db("comments").select("status"), {
          groupBy: "comments.status",
          values: ["approved", "missing"],
          orderBy: [{ column: "comments.id", order: "asc" }],
          limit: 1,
          offset: 0,
        }),
        CALL
      )

      deepStrictEqual(
        rows.map(row => row["status"]),
        ["approved"]
      )
    })
  })
}

export { testLimitFn }
