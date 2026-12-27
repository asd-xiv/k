import { notStrictEqual, strictEqual } from "node:assert"
import { describe, test } from "node:test"

import { formatLinkKey } from "./format-link-key.ts"

describe("reads/utils/format-link-key :: formatLinkKey :: valid", () => {
  test("given [an id as a number, a bigint and a string] should [format the same key]", () => {
    strictEqual(formatLinkKey(7), "7")
    strictEqual(formatLinkKey(7n), "7")
    strictEqual(formatLinkKey("7"), "7")
  })
})

describe("reads/utils/format-link-key :: formatLinkKey :: edge", () => {
  test("given [two dates in the same second] should [format two keys]", () => {
    notStrictEqual(formatLinkKey(new Date(1000)), formatLinkKey(new Date(1500)))
  })

  test("given [two equal dates] should [format the same key]", () => {
    strictEqual(formatLinkKey(new Date(1500)), formatLinkKey(new Date(1500)))
  })

  test("given [two buffers that are not text] should [format two keys]", () => {
    notStrictEqual(
      formatLinkKey(Buffer.from([0x80])),
      formatLinkKey(Buffer.from([0x81]))
    )
  })
})
