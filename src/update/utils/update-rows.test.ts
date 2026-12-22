import { deepStrictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import { updateRows } from "./update-rows.ts"
import { buildTestContext } from "#self/_test-utils/setup.ts"
import type { Context } from "#self/context.ts"

let context: Context

before(async () => {
  context = await buildTestContext()
})

after(() => context.db.destroy())

describe("update/utils/update-rows :: updateRows :: valid", () => {
  test("given [data with a transformed column] should [write it with the write transform, and return only the fields, with the read transform]", async () => {
    const rows = await updateRows(context, "todos", {
      fn: "updateMany",
      query: context.db("todos").where("id", 2),
      data: { meta: { labels: ["late"] } },
      fields: ["meta"],
    })

    deepStrictEqual(rows, [{ meta: { labels: ["late"] } }])
  })
})
