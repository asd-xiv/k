import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { KInstance } from "#self/build-k.ts"

declare const k: KInstance<TestModels>

describe("writes/create-many/create-many :: createMany :: valid", () => {
  test("given [fields] should [return only those columns of each row]", async () => {
    expect(
      await k.createMany("tags", {
        data: [{ slug: "bug", name: "Bug" }],
        fields: ["slug"],
      })
    ).type.toBe<{ slug: string }[]>()
  })

  test("given [fields and batch options] should [type the rows of each batch by the fields]", () => {
    void k.createMany("tags", {
      data: [{ slug: "bug", name: "Bug" }],
      fields: ["slug"],
      batchSize: 10,
      onBatchComplete: rows => {
        expect(rows).type.toBe<{ slug: string }[]>()
      },
    })
  })
})

describe("writes/create-many/create-many :: createMany :: invalid", () => {
  test("given [onBatchError without batchSize] should [fail]", () => {
    // @ts-expect-error Property 'batchSize' is missing
    void k.createMany("tags", {
      data: [{ slug: "bug", name: "Bug" }],
      fields: ["slug"],
      onBatchError: () => undefined,
    })
  })
})
