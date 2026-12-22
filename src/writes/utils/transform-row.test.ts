import { deepStrictEqual } from "node:assert"
import { describe, test } from "node:test"

import { transformRow } from "./transform-row.ts"

describe("writes/utils/transform-row :: transformRow :: valid", () => {
  test("given [a function for a column] should [run it on that column only]", () => {
    deepStrictEqual(
      transformRow(
        { meta: (value): unknown => JSON.parse(String(value)) },
        { id: 1, meta: '{"labels":[]}' }
      ),
      { id: 1, meta: { labels: [] } }
    )
  })
})

describe("writes/utils/transform-row :: transformRow :: edge", () => {
  test("given [a function for a column the row lacks] should [leave the row without it]", () => {
    deepStrictEqual(transformRow({ meta: String }, { id: 1 }), { id: 1 })
  })
})
