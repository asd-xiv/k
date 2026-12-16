import { strictEqual } from "node:assert"
import { describe, test } from "node:test"

import { formatShape } from "./format-shape.ts"

describe("utils/format-shape :: formatShape :: valid", () => {
  test("given [an object] should [format its keys and the type of each value]", () => {
    strictEqual(
      formatShape({ email: "ada@example.com", tags: ["a"], meta: null }),
      "{ email: String, tags: Array, meta: Null }"
    )
  })

  test("given [anything but an object] should [format its type]", () => {
    strictEqual(formatShape(5), "Number")
    strictEqual(formatShape(undefined), "Undefined")
  })
})

describe("utils/format-shape :: formatShape :: edge", () => {
  test("given [an empty object] should [format it as {}]", () => {
    strictEqual(formatShape({}), "{}")
  })
})
