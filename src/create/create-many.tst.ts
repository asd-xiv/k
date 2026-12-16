import { describe, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { K } from "#self/build-k.ts"

declare const k: K<TestModels>

describe("create/create-many :: createMany :: invalid", () => {
  test("given [onBatchError without batchSize] should [fail]", () => {
    // @ts-expect-error Property 'batchSize' is missing
    void k.createMany("tags", {
      data: [{ slug: "bug", name: "Bug" }],
      onBatchError: () => undefined,
    })
  })
})
