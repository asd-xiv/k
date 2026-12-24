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

  test("given [fields and a batch] should [type the rows of each batch by the fields]", () => {
    void k.createMany("tags", {
      data: [{ slug: "bug", name: "Bug" }],
      fields: ["slug"],
      batch: {
        size: 10,
        onComplete: rows => {
          expect(rows).type.toBe<{ slug: string }[]>()
        },
      },
    })
  })
})

describe("writes/create-many/create-many :: createMany :: invalid", () => {
  test("given [a batch without a size] should [fail]", () => {
    void k.createMany("tags", {
      data: [{ slug: "bug", name: "Bug" }],
      fields: ["slug"],
      // @ts-expect-error Property 'size' is missing
      batch: { onError: () => undefined },
    })
  })
})
