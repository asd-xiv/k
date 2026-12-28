import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { KInstance } from "#self/build-k.ts"

declare const k: KInstance<TestModels>

describe("reads/get-one/get-one :: getOne :: valid", () => {
  test("given [fields] should [return the row]", async () => {
    expect(
      await k.getOne("tags", {
        fields: ["slug", "name"],
        where: { slug: "bug" },
      })
    ).type.toBe<{ slug: string; name: string }>()
  })
})
