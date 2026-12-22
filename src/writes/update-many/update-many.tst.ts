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
        fields: ["name"],
      })
    ).type.toBe<{ name: string }[]>()
  })

  test("given [batch options] should [type the failed keys by the primary key]", () => {
    void k.updateMany("tags", {
      where: { name: "Bug" },
      data: { name: "Bugs" },
      fields: ["name"],
      batchSize: 10,
      onBatchError: (_error, keys) => {
        expect(keys).type.toBe<string[]>()
      },
    })
  })

  test("given [fields and batch options] should [type the rows of each batch by the fields]", () => {
    void k.updateMany("tags", {
      where: { name: "Bug" },
      data: { name: "Bugs" },
      fields: ["name"],
      batchSize: 10,
      onBatchComplete: rows => {
        expect(rows).type.toBe<{ name: string }[]>()
      },
    })
  })
})
