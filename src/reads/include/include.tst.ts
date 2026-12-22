import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { KInstance } from "#self/build-k.ts"

declare const k: KInstance<TestModels>
declare const ROWS: { id: number; title: string; rank: number }[]

describe("reads/include/include :: include :: valid", () => {
  test("given [rows any query read] should [keep their type, and add the relations]", async () => {
    expect(
      await k.include("todos", ROWS, {
        comments: { fields: ["body"], limit: 10 },
      })
    ).type.toBe<
      {
        id: number
        title: string
        rank: number
        comments: { body: string }[]
      }[]
    >()
  })
})

describe("reads/include/include :: include :: invalid", () => {
  test("given [rows without the column a relation links by] should [fail on the rows]", () => {
    const titles = ROWS.map(({ title }) => ({ title }))

    // @ts-expect-error Argument of type '{ title: string; }[]' is not assignable to parameter of type 'readonly Pick<Todo, "id">[]'
    void k.include("todos", titles, {
      comments: { fields: ["body"], limit: 1 },
    })
  })
})
