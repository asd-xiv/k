import { strictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import type { K } from "#self/build-k.ts"

let k: K<TestModels>

before(async () => {
  k = await buildTestK()
})

after(() => k.db.destroy())

describe("count/count :: count :: valid", () => {
  test("given [no where] should [count every row, as a number]", async () => {
    strictEqual(await k.count("comments"), 7)
  })

  test("given [a where] should [count the rows that match]", async () => {
    strictEqual(
      await k.count("comments", { where: { tags: { some: { slug: "bug" } } } }),
      2
    )
  })
})

describe("count/count :: count :: edge", () => {
  test("given [no row matches] should [return 0]", async () => {
    strictEqual(await k.count("todos", { where: { owner_id: 3 } }), 0)
  })
})
