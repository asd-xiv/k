import { strictEqual } from "node:assert"
import { describe, test } from "node:test"

import { postgresql } from "./postgresql.ts"
import { limitByJoin } from "../utils/limit-by-join.ts"
import { limitByWindowFn } from "../utils/limit-by-window-fn.ts"

describe("dialects/postgresql/postgresql :: pickLimitFn :: valid", () => {
  test("given [an include without a where or a junction] should [pick the join]", () => {
    strictEqual(
      postgresql.pickLimitFn({ hasWhere: false, hasJunction: false }),
      limitByJoin
    )
  })

  test("given [an include with a where or a junction] should [pick the window function]", () => {
    strictEqual(
      postgresql.pickLimitFn({ hasWhere: true, hasJunction: false }),
      limitByWindowFn
    )
    strictEqual(
      postgresql.pickLimitFn({ hasWhere: false, hasJunction: true }),
      limitByWindowFn
    )
  })
})
