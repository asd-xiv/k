import { deepStrictEqual, rejects } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK, findQueryContexts } from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"
import { KNotFoundError } from "#self/k-error.ts"

let k: KInstance<TestModels>

before(async () => {
  k = await buildTestK()
})

after(() => k.db.destroy())

describe("writes/delete-one/delete-one :: deleteOne :: valid", () => {
  test("given [the primary key] should [delete that row only]", async () => {
    await k.deleteOne("tags", { where: { slug: "idea" } })

    deepStrictEqual(await k.db("tags").orderBy("slug").pluck("slug"), [
      "bug",
      "question",
    ])
  })

  test("given [a label] should [name the call and the label on its query]", async () => {
    await k.create("tags", {
      data: { slug: "spam", name: "Spam" },
      fields: ["slug"],
    })

    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.deleteOne("tags", { label: "tag/delete", where: { slug: "spam" } })
      ),
      [{ fn: "deleteOne", table: "tags", label: "tag/delete" }]
    )
  })
})

describe("writes/delete-one/delete-one :: deleteOne :: invalid", () => {
  test("given [a primary key no row has] should [throw a KNotFoundError]", async () => {
    await rejects(k.deleteOne("todos", { where: { id: 0 } }), KNotFoundError)
  })
})
