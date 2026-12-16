import { deepStrictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import type { K } from "#self/build-k.ts"

let k: K<TestModels>

before(async () => {
  k = await buildTestK({ isSeeded: false })
})

after(() => k.db.destroy())

describe("create/create-many :: createMany :: valid", () => {
  test("given [data and a batchSize] should [insert the rows, and return the rows of every batch, flat]", async () => {
    const tags = [
      { slug: "a", name: "A" },
      { slug: "b", name: "B" },
      { slug: "c", name: "C" },
    ]

    deepStrictEqual(
      await k.createMany("tags", { data: tags, batchSize: 2 }),
      tags
    )
  })
})
