import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { KInstance } from "#self/build-k.ts"

declare const k: KInstance<TestModels>

describe("writes/update-one/update-one :: updateOne :: valid", () => {
  test("given [the primary key of the model, and fields] should [return only those columns]", async () => {
    expect(
      await k.updateOne("tags", {
        where: { slug: "bug" },
        data: { name: "Bugs" },
        fields: ["slug", "name"],
      })
    ).type.toBe<{ slug: string; name: string }>()
  })
})

describe("writes/update-one/update-one :: updateOne :: invalid", () => {
  test("given [a column that is not the primary key] should [fail]", () => {
    void k.updateOne("tags", {
      // @ts-expect-error Object literal may only specify known properties, and 'name' does not exist in type 'Pick<Tag, "slug">'
      where: { name: "Bug" },
      data: { name: "Bugs" },
      fields: ["slug", "name"],
    })
  })
})
