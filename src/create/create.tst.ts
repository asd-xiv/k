import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { Todo } from "#self/_test-utils/tables.ts"
import type { K } from "#self/build-k.ts"

declare const k: K<TestModels>

describe("create/create :: create :: valid", () => {
  test("given [data without the generated id] should [return the whole row]", async () => {
    expect(
      await k.create("todos", {
        data: {
          owner_id: 1,
          title: "Ship k",
          status: "open",
          created_at: "2026-02-01",
          meta: null,
        },
      })
    ).type.toBe<Todo>()
  })
})

describe("create/create :: create :: invalid", () => {
  test("given [data without a required column] should [fail]", () => {
    // @ts-expect-error Property 'slug' is missing in type '{ name: string; }'
    void k.create("tags", { data: { name: "Bug" } })
  })
})
