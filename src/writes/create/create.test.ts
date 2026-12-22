import { deepStrictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK, findQueryContexts } from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"

let k: KInstance<TestModels>

before(async () => {
  k = await buildTestK({ isSeeded: false })
})

after(() => k.db.destroy())

describe("writes/create/create :: create :: valid", () => {
  test("given [data and fields] should [insert a row, and return it, with the columns the database set]", async () => {
    deepStrictEqual(
      await k.create("users", {
        data: { name: "Ada", email: "ada@example.com" },
        fields: ["id", "name"],
      }),
      { id: 1, name: "Ada" }
    )
  })

  test("given [a label] should [name the call and the label on its query]", async () => {
    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.create("users", {
          label: "signup",
          data: { name: "Grace", email: "grace@example.com" },
          fields: ["id"],
        })
      ),
      [{ fn: "create", table: "users", label: "signup" }]
    )
  })
})
