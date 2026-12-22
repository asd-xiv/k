import { deepStrictEqual, rejects } from "node:assert"
import { after, describe, test } from "node:test"

import { labelQuery } from "./label-query.ts"
import { buildKnex } from "#self/_test-utils/setup.ts"

const db = buildKnex()

after(() => db.destroy())

describe("utils/label-query :: labelQuery :: valid", () => {
  test("given [a call with an include and a label] should [put each under the k key of the queryContext]", () => {
    deepStrictEqual(
      labelQuery(db("todos"), {
        fn: "findMany",
        table: "todos",
        include: "comments.author",
        label: "feed/list",
      }).queryContext(),
      {
        k: {
          fn: "findMany",
          table: "todos",
          include: "comments.author",
          label: "feed/list",
        },
      }
    )
  })

  test("given [a query that fails] should [pass the k object to each query-error listener]", async () => {
    const contexts: unknown[] = []
    db.on(
      "query-error",
      (_: unknown, query: { queryContext?: { k?: unknown } }) => {
        contexts.push(query.queryContext?.k)
      }
    )

    await rejects(
      labelQuery(db("k_missing"), { fn: "count", table: "k_missing" }).select(
        "*"
      )
    )
    deepStrictEqual(contexts, [{ fn: "count", table: "k_missing" }])
  })
})

describe("utils/label-query :: labelQuery :: edge", () => {
  test("given [a call without an include or a label] should [leave both keys out]", () => {
    deepStrictEqual(
      labelQuery(db("todos"), {
        fn: "count",
        table: "todos",
        label: undefined,
      }).queryContext(),
      { k: { fn: "count", table: "todos" } }
    )
  })
})
