import { deepStrictEqual, strictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { Knex } from "knex"

import { getDialect } from "./index.ts"
import type { KDialect, Sort } from "./index.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import { queryRows } from "#self/utils/query-rows.ts"

const CALL = { fn: "findMany", table: "comments" }

// A dialect can pick another function for each kind of include. Each one makes
// the same promises
const INCLUDES = {
  "an include": { hasWhere: false, hasJunction: false },
  "an include with a where": { hasWhere: true, hasJunction: false },
  "an include through a junction": { hasWhere: false, hasJunction: true },
}

let db: Knex

before(async () => {
  ;({ db } = await buildTestK())
})

after(() => db.destroy())

for (const [name, include] of Object.entries(INCLUDES)) {
  const limitFn: ReturnType<KDialect["pickLimitFn"]> = (...params) =>
    getDialect((db.client as Knex.Client).dialect).pickLimitFn(include)(
      ...params
    )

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

  describe(`dialects/index :: pickLimitFn of ${name} :: valid`, () => {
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

  describe(`dialects/index :: pickLimitFn of ${name} :: edge`, () => {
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
