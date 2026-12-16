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

describe("delete/delete-one :: deleteOne :: valid", () => {
  test("given [the primary key] should [delete that row only]", async () => {
    await k.deleteOne("tags", { where: { slug: "idea" } })

    deepStrictEqual(await k.db("tags").orderBy("slug").pluck("slug"), [
      "bug",
      "question",
    ])
  })
})

describe("delete/delete-one :: deleteOne :: invalid", () => {
  test("given [a primary key no row has] should [throw a KNotFoundError]", async () => {
    await rejects(k.deleteOne("todos", { where: { id: 0 } }), KNotFoundError)
  })
})
