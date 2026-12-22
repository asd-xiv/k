import { deepStrictEqual, rejects } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK, findQueryContexts } from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"
import { KValidationError } from "#self/k-error.ts"

let k: KInstance<TestModels>

before(async () => {
  k = await buildTestK({ isSeeded: false })
})

after(() => k.db.destroy())

describe("writes/create-many/create-many :: createMany :: valid", () => {
  test("given [data and a batchSize] should [insert the rows, and return the rows of every batch, flat]", async () => {
    const tags = [
      { slug: "a", name: "A" },
      { slug: "b", name: "B" },
      { slug: "c", name: "C" },
    ]

    deepStrictEqual(
      await k.createMany("tags", {
        data: tags,
        fields: ["slug", "name"],
        batchSize: 2,
      }),
      tags
    )
  })

  test("given [a label and a batchSize] should [name the call and the label on the query of each batch]", async () => {
    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.createMany("tags", {
          label: "tags/import",
          data: [
            { slug: "d", name: "D" },
            { slug: "e", name: "E" },
          ],
          fields: ["slug"],
          batchSize: 1,
        })
      ),
      [
        { fn: "createMany", table: "tags", label: "tags/import" },
        { fn: "createMany", table: "tags", label: "tags/import" },
      ]
    )
  })
})

describe("writes/create-many/create-many :: createMany :: invalid", () => {
  test("given [empty fields and a batchSize] should [throw a KValidationError before the first batch, and insert no row]", async t => {
    const onBatchError = t.mock.fn()

    await rejects(
      k.createMany("tags", {
        data: [{ slug: "f", name: "F" }],
        // @ts-expect-error Fields from outside the types
        fields: [],
        batchSize: 1,
        onBatchError,
      }),
      KValidationError
    )
    deepStrictEqual(
      [
        onBatchError.mock.callCount(),
        await k.count("tags", { where: { slug: "f" } }),
      ],
      [0, 0]
    )
  })
})
