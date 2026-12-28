import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { KInstance } from "#self/build-k.ts"

declare const k: KInstance<TestModels>

describe("writes/update-many/update-many :: updateMany :: valid", () => {
  test("given [fields] should [return only those columns of each row]", async () => {
    expect(
      await k.updateMany("tags", {
        where: { name: "Bug" },
        data: { name: "Bugs" },
        fields: ["slug", "name"],
      })
    ).type.toBe<{ slug: string; name: string }[]>()
  })

  test("given [a batch] should [type the failed keys by the primary key]", () => {
    void k.updateMany("tags", {
      where: { name: "Bug" },
      data: { name: "Bugs" },
      fields: ["slug", "name"],
      batch: {
        size: 10,
        onError: (_error, keys) => {
          expect(keys).type.toBe<string[]>()
        },
      },
    })
  })

  test("given [fields and a batch] should [type the rows of each batch by the fields]", () => {
    void k.updateMany("tags", {
      where: { name: "Bug" },
      data: { name: "Bugs" },
      fields: ["slug", "name"],
      batch: {
        size: 10,
        onComplete: rows => {
          expect(rows).type.toBe<{ slug: string; name: string }[]>()
        },
      },
    })
  })
})
