import { deepStrictEqual, rejects, strictEqual } from "node:assert"
import { afterEach, beforeEach, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import type { K } from "#self/build-k.ts"
import { KValidationError } from "#self/k-error.ts"

let k: K<TestModels>

beforeEach(async () => {
  k = await buildTestK()
})

afterEach(() => k.db.destroy())

describe("delete/delete-many :: deleteMany :: valid", () => {
  test("given [a where] should [delete the rows that match, and return their count]", async () => {
    strictEqual(
      await k.deleteMany("comment_tags", { where: { tag_slug: "bug" } }),
      2
    )
    deepStrictEqual(await k.db("comment_tags").pluck("tag_slug"), [
      "question",
      "question",
    ])
  })

  test("given [a batchSize] should [return the count of every batch, summed]", async () => {
    strictEqual(
      await k.deleteMany("comments", {
        where: { id: { not: [1, 5, 6] } },
        batchSize: 3,
      }),
      4
    )
  })
})

describe("delete/delete-many :: deleteMany :: invalid", () => {
  test("given [an empty where] should [throw a KValidationError, and delete no row]", async () => {
    await rejects(k.deleteMany("comments", { where: {} }), KValidationError)
    strictEqual(await k.count("comments"), 7)
  })
})
