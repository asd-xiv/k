import { deepStrictEqual, strictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK, findQueryContexts } from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"

let k: KInstance<TestModels>

before(async () => {
  k = await buildTestK()
})

after(() => k.db.destroy())

describe("reads/count/count :: count :: valid", () => {
  test("given [no where] should [count every row, as a number]", async () => {
    strictEqual(await k.count("comments"), 7)
  })

  test("given [a where] should [count the rows that match]", async () => {
    strictEqual(
      await k.count("comments", { where: { tags: { some: { slug: "bug" } } } }),
      2
    )
  })

  test("given [a label] should [name the call and the label on its query]", async () => {
    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.count("todos", { label: "todos/count" })
      ),
      [{ fn: "count", table: "todos", label: "todos/count" }]
    )
  })
})

describe("reads/count/count :: count :: edge", () => {
  test("given [no row matches] should [return 0]", async () => {
    strictEqual(await k.count("todos", { where: { owner_id: 3 } }), 0)
  })
})
