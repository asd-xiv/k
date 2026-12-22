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

describe("reads/exists/exists :: exists :: valid", () => {
  test("given [a where that a row matches] should [return true]", async () => {
    strictEqual(
      await k.exists("todos", { where: { owner: { name: "Grace" } } }),
      true
    )
  })

  test("given [a where that no row matches] should [return false]", async () => {
    strictEqual(await k.exists("todos", { where: { owner_id: 3 } }), false)
  })

  test("given [a label] should [name the call and the label on its query]", async () => {
    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.exists("todos", { label: "todo/check", where: { id: 1 } })
      ),
      [{ fn: "exists", table: "todos", label: "todo/check" }]
    )
  })
})
