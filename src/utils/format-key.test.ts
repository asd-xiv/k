import { notStrictEqual, strictEqual } from "node:assert"
import { describe, test } from "node:test"

import { formatKey } from "./format-key.ts"

describe("utils/format-key :: formatKey :: valid", () => {
  test("given [an id as a number, a bigint and a string] should [format the same key]", () => {
    strictEqual(formatKey(7), "7")
    strictEqual(formatKey(7n), "7")
    strictEqual(formatKey("7"), "7")
  })
})

describe("utils/format-key :: formatKey :: edge", () => {
  test("given [two dates in the same second] should [format two keys]", () => {
    notStrictEqual(formatKey(new Date(1000)), formatKey(new Date(1500)))
  })

  test("given [two equal dates] should [format the same key]", () => {
    strictEqual(formatKey(new Date(1500)), formatKey(new Date(1500)))
  })

  test("given [two buffers that are not text] should [format two keys]", () => {
    notStrictEqual(
      formatKey(Buffer.from([0x80])),
      formatKey(Buffer.from([0x81]))
    )
  })
})
