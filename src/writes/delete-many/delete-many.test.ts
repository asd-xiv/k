import { deepStrictEqual, rejects, strictEqual } from "node:assert"
import { afterEach, beforeEach, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK, findQueryContexts } from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"
import { KValidationError } from "#self/k-error.ts"

let k: KInstance<TestModels>

beforeEach(async () => {
  k = await buildTestK()
})

afterEach(() => k.db.destroy())

describe("writes/delete-many/delete-many :: deleteMany :: valid", () => {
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

  test("given [a batch] should [return the count of every batch, summed]", async () => {
    strictEqual(
      await k.deleteMany("comments", {
        where: { id: { not: [1, 5, 6] } },
        batch: { size: 3 },
      }),
      4
    )
  })

  test("given [a label and a batch] should [put the call in the query of the ids, and in the query of each batch]", async () => {
    const call = { fn: "deleteMany", table: "comments", label: "spam/purge" }

    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.deleteMany("comments", {
          label: "spam/purge",
          where: { id: { not: [1, 5, 6] } },
          batch: { size: 2 },
        })
      ),
      [call, call, call]
    )
  })
})

describe("writes/delete-many/delete-many :: deleteMany :: invalid", () => {
  test("given [an empty where] should [throw a KValidationError, and delete no row]", async () => {
    await rejects(k.deleteMany("comments", { where: {} }), KValidationError)
    strictEqual(await k.count("comments"), 7)
  })
})
