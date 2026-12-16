import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { K } from "#self/build-k.ts"

declare const k: K<TestModels>

describe("update/update-many :: updateMany :: valid", () => {
  test("given [batch options] should [type the failed keys by the primary key]", () => {
    void k.updateMany("tags", {
      where: { name: "Bug" },
      data: { name: "Bugs" },
      batchSize: 10,
      onBatchError: (_error, keys) => {
        expect(keys).type.toBe<string[]>()
      },
    })
  })
})
