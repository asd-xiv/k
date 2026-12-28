import { deepStrictEqual, match } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { Knex } from "knex"

import { toRank } from "./to-rank.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import { queryRows } from "#self/utils/query-rows.ts"

let db: Knex

before(async () => {
  ;({ db } = await buildTestK())
})

after(() => db.destroy())

const findRanks = async (options: Parameters<typeof toRank>[1]) => {
  const rows = await queryRows(
    db("comments")
      .select("id", toRank(db, options))
      .whereIn("id", [1, 2, 5, 6])
      .orderBy("id"),
    { fn: "findMany", table: "comments" }
  )

  return rows.map(row => [Number(row["id"]), Number(row["k_rank"])])
}

describe("dialects/utils/to-rank :: toRank :: valid", () => {
  test("given [a sort] should [number the rows by it, from 1]", async () => {
    deepStrictEqual(
      await findRanks({ orderBy: [{ column: "id", order: "desc" }] }),
      [
        [1, 4],
        [2, 3],
        [5, 2],
        [6, 1],
      ]
    )
  })

  test("given [a partitionBy] should [start each group again at 1]", async () => {
    deepStrictEqual(
      await findRanks({
        partitionBy: "todo_id",
        orderBy: [{ column: "id", order: "desc" }],
      }),
      [
        [1, 2],
        [2, 1],
        [5, 2],
        [6, 1],
      ]
    )
  })

  test("given [several sorts] should [rank by each in order]", async () => {
    deepStrictEqual(
      await findRanks({
        orderBy: [
          { column: "todo_id", order: "asc" },
          { column: "id", order: "desc" },
        ],
      }),
      [
        [1, 2],
        [2, 1],
        [5, 4],
        [6, 3],
      ]
    )
  })
})

describe("dialects/utils/to-rank :: toRank :: edge", () => {
  test("given [an empty orderBy] should [number each row once]", async () => {
    const ranks = await findRanks({ orderBy: [] })

    deepStrictEqual(
      ranks.map(([, rank = 0]) => rank).toSorted((a, b) => a - b),
      [1, 2, 3, 4]
    )
  })
})

describe("dialects/utils/to-rank :: toRank :: invalid", () => {
  test("given [a direction from outside the types] should [sort asc, and leave its text out of the SQL]", () => {
    const { sql } = toRank(db, {
      orderBy: [
        {
          column: "comments.id",
          // @ts-expect-error A direction from outside the types
          order: "desc; drop table comments",
        },
      ],
    }).toSQL()

    match(sql, /^row_number\(\) over \(order by \S+ asc\) as \S+$/)
  })
})
