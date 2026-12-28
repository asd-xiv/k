import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { KInstance } from "#self/build-k.ts"
import type { Include } from "#self/reads/types.ts"

declare const k: KInstance<TestModels>
declare const ROWS: { id: number; title: string; rank: number }[]

describe("reads/include/include :: include :: valid", () => {
  test("given [rows any query read] should [keep their type, and add the relations]", async () => {
    expect(
      await k.include("todos", {
        rows: ROWS,
        include: {
          comments: { fields: ["id", "body"], limit: 10 },
        },
      })
    ).type.toBe<
      {
        id: number
        title: string
        rank: number
        comments: { id: number; body: string }[]
      }[]
    >()
  })
})

describe("reads/include/include :: include :: edge", () => {
  test("given [a variable typed Include] should [take rows with their primary key, and no other row]", () => {
    const titles = ROWS.map(({ title }) => ({ title }))
    const include: Include<TestModels, "todos"> = {
      comments: { fields: ["id", "body"], limit: 1 },
    }

    void k.include("todos", { rows: ROWS, include })
    void k.include("todos", {
      // @ts-expect-error Property 'id' is missing in type '{ title: string; }'
      rows: titles,
      include,
    })
  })
})

// ROWS has no `owner_id`, the column `owner` links by. No call names `owner`,
// so TypeScript must not ask for it
describe("reads/include/include :: include :: invalid", () => {
  test("given [a field the related table lacks] should [fail on the field only]", () => {
    void k.include("todos", {
      rows: ROWS,
      // @ts-expect-error Type '"bodi"' is not assignable to type 'ColumnName<"comments">'
      include: { comments: { fields: ["id", "bodi"], limit: 1 } },
    })
  })

  test("given [a relation the table lacks] should [fail on the relation only]", () => {
    void k.include("todos", {
      rows: ROWS,
      // @ts-expect-error 'coments' does not exist in type 'Include<
      include: { coments: { fields: ["id", "body"], limit: 1 } },
    })
  })

  test("given [a many relation without a limit] should [fail on the relation only]", () => {
    void k.include("todos", {
      rows: ROWS,
      // @ts-expect-error Property 'limit' is missing
      include: { comments: { fields: ["id", "body"] } },
    })
  })

  test("given [rows without the column a relation links by] should [fail on the rows]", () => {
    const titles = ROWS.map(({ title }) => ({ title }))

    void k.include("todos", {
      // @ts-expect-error Type '{ title: string; }[]' is not assignable to type 'readonly Pick<Todo, "id">[]'
      rows: titles,
      include: {
        comments: { fields: ["id", "body"], limit: 1 },
      },
    })
  })
})
