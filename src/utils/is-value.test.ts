import { deepStrictEqual } from "node:assert"
import { describe, test } from "node:test"

import { isValue } from "./is-value.ts"

describe("utils/is-value :: isValue :: valid", () => {
  test("given [a value knex sends as written] should [return true]", () => {
    deepStrictEqual(
      ["a", 1, true, 1n, new Date(0), Buffer.from("a"), null].map(isValue),
      [true, true, true, true, true, true, true]
    )
  })
})

describe("utils/is-value :: isValue :: edge", () => {
  test("given [undefined, an object, an array or a function] should [return false]", () => {
    deepStrictEqual([undefined, { gt: 1 }, [1], () => 1].map(isValue), [
      false,
      false,
      false,
      false,
    ])
  })
})
