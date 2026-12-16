import { deepStrictEqual, rejects } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import type { K } from "#self/build-k.ts"
import { KNotFoundError } from "#self/k-error.ts"

let k: K<TestModels>

before(async () => {
  k = await buildTestK()
})

after(() => k.db.destroy())

describe("update/update-one :: updateOne :: valid", () => {
  test("given [the primary key of the model, and data] should [update that row, and return it]", async () => {
    deepStrictEqual(
      await k.updateOne("tags", {
        where: { slug: "bug" },
        data: { name: "Bugs" },
      }),
      { slug: "bug", name: "Bugs" }
    )
  })
})

describe("update/update-one :: updateOne :: invalid", () => {
  test("given [a primary key no row has] should [throw a KNotFoundError]", async () => {
    await rejects(
      k.updateOne("todos", { where: { id: 0 }, data: { title: "x" } }),
      KNotFoundError
    )
  })
})
