import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { Tag } from "#self/_test-utils/tables.ts"
import type { K } from "#self/build-k.ts"

declare const k: K<TestModels>

describe("update/update-one :: updateOne :: valid", () => {
  test("given [the primary key of the model] should [return the whole row]", async () => {
    expect(
      await k.updateOne("tags", {
        where: { slug: "bug" },
        data: { name: "Bugs" },
      })
    ).type.toBe<Tag>()
  })
})

describe("update/update-one :: updateOne :: invalid", () => {
  test("given [a column that is not the primary key] should [fail]", () => {
    void k.updateOne("tags", {
      // @ts-expect-error Object literal may only specify known properties, and 'name' does not exist in type 'Pick<Tag, "slug">'
      where: { name: "Bug" },
      data: { name: "Bugs" },
    })
  })
})
