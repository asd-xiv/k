import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { KInstance } from "#self/build-k.ts"

declare const k: KInstance<TestModels>

describe("writes/create/create :: create :: valid", () => {
  test("given [data without the generated id, and fields] should [return only those columns]", async () => {
    expect(
      await k.create("todos", {
        data: {
          owner_id: 1,
          title: "Ship k",
          status: "open",
          created_at: "2026-02-01",
          meta: null,
        },
        fields: ["id", "title"],
      })
    ).type.toBe<{ id: number; title: string }>()
  })
})

describe("writes/create/create :: create :: invalid", () => {
  test("given [data without a required column] should [fail]", () => {
    // @ts-expect-error Property 'slug' is missing in type '{ name: string; }'
    void k.create("tags", { data: { name: "Bug" }, fields: ["slug"] })
  })

  test("given [no fields] should [fail]", () => {
    // @ts-expect-error Property 'fields' is missing
    void k.create("tags", { data: { slug: "bug", name: "Bug" } })
  })

  test("given [fields without the primary key] should [fail, and name the key]", () => {
    void k.create("tags", {
      data: { slug: "bug", name: "Bug" },
      // @ts-expect-error is not assignable to type '"fields must name the primary key 'slug'"'
      fields: ["name"],
    })
  })

  test("given [a typo in fields] should [fail on the typo]", () => {
    void k.create("tags", {
      data: { slug: "bug", name: "Bug" },
      // @ts-expect-error Type '"nam"' is not assignable to type 'ColumnName<"tags">'. Did you mean '"name"'?
      fields: ["nam"],
    })
  })
})
