import { deepStrictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import { insertRows } from "./insert-rows.ts"
import { buildTestContext } from "#self/_test-utils/setup.ts"
import type { Context } from "#self/context.ts"

let context: Context

before(async () => {
  context = await buildTestContext()
})

after(() => context.db.destroy())

const TODO = {
  owner_id: 3,
  title: "Ship k",
  status: "open",
  created_at: "2026-02-01",
}

describe("create/utils/insert-rows :: insertRows :: valid", () => {
  test("given [rows with a transformed column] should [write it with the write transform, and return the fields with the read transform]", async () => {
    deepStrictEqual(
      await insertRows(
        context,
        "todos",
        [
          { ...TODO, meta: { labels: ["work"] } },
          { ...TODO, meta: null },
        ],
        { fn: "createMany", fields: ["id", "meta"] }
      ),
      [
        { id: 6, meta: { labels: ["work"] } },
        { id: 7, meta: null },
      ]
    )
  })
})
