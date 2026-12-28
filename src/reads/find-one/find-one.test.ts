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

describe("reads/find-one/find-one :: findOne :: valid", () => {
  test("given [a where and an orderBy] should [return the first row]", async () => {
    deepStrictEqual(
      await k.findOne("todos", {
        fields: ["id", "title"],
        where: { owner_id: 1 },
        orderBy: { created_at: "desc" },
      }),
      { id: 3, title: "Call mom" }
    )
  })

  test("given [a label] should [name the call and the label on its query]", async () => {
    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.findOne("todos", {
          label: "todo/show",
          fields: ["id"],
          where: { id: 1 },
        })
      ),
      [{ fn: "findOne", table: "todos", label: "todo/show" }]
    )
  })
})

describe("reads/find-one/find-one :: findOne :: edge", () => {
  test("given [no row matches] should [return undefined]", async () => {
    strictEqual(
      await k.findOne("todos", { fields: ["id"], where: { owner_id: 3 } }),
      undefined
    )
  })
})
