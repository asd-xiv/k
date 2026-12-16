import { deepStrictEqual, throws } from "node:assert"
import { describe, test } from "node:test"

import { toSorts } from "./to-sorts.ts"

describe("find/utils/to-sorts :: toSorts :: valid", () => {
  test("given [an orderBy object] should [return its columns, named with the table, in key order]", () => {
    deepStrictEqual(toSorts("todos", { created_at: "desc", id: "asc" }), [
      { column: "todos.created_at", order: "desc" },
      { column: "todos.id", order: "asc" },
    ])
  })
})

describe("find/utils/to-sorts :: toSorts :: edge", () => {
  test("given [no orderBy] should [return no sorts]", () => {
    deepStrictEqual(toSorts("todos"), [])
  })
})

describe("find/utils/to-sorts :: toSorts :: invalid", () => {
  test("given [a direction other than asc or desc] should [throw a KValidationError naming the column with its table]", () => {
    throws(() => toSorts("todos", { id: "desc; drop table todos" }), {
      name: "KValidationError",
      message: /'todos\.id' must be 'asc' or 'desc'/,
    })
  })
})
