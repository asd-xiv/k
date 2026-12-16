import { deepStrictEqual, strictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import type { K } from "#self/build-k.ts"

let k: K<TestModels>

before(async () => {
  k = await buildTestK()
})

after(() => k.db.destroy())

describe("find/find-one :: findOne :: valid", () => {
  test("given [a where and an orderBy] should [return the first row]", async () => {
    deepStrictEqual(
      await k.findOne("todos", {
        fields: ["title"],
        where: { owner_id: 1 },
        orderBy: { created_at: "desc" },
      }),
      { title: "Call mom" }
    )
  })
})

describe("find/find-one :: findOne :: edge", () => {
  test("given [no row matches] should [return undefined]", async () => {
    strictEqual(
      await k.findOne("todos", { fields: ["id"], where: { owner_id: 3 } }),
      undefined
    )
  })
})
