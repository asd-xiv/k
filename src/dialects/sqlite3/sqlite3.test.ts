import { strictEqual } from "node:assert"
import { describe, test } from "node:test"

import { sqlite3 } from "./sqlite3.ts"
import { limitByWindowFn } from "../utils/limit-by-window-fn.ts"

describe("dialects/sqlite3/sqlite3 :: pickLimitFn :: valid", () => {
  test("given [any include] should [pick the window function]", () => {
    strictEqual(
      sqlite3.pickLimitFn({ hasWhere: false, hasJunction: false }),
      limitByWindowFn
    )
  })
})
