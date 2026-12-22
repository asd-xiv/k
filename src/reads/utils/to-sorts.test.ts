import { deepStrictEqual, throws } from "node:assert"
import { describe, test } from "node:test"

import { toSorts } from "./to-sorts.ts"

const CALL = { fn: "findMany", name: "todos.comments" }

describe("reads/utils/to-sorts :: toSorts :: valid", () => {
  test("given [an orderBy object] should [return its columns, named with the table, in key order]", () => {
    deepStrictEqual(toSorts("todos", { created_at: "desc", id: "asc" }, CALL), [
      { column: "todos.created_at", order: "desc" },
      { column: "todos.id", order: "asc" },
    ])
  })
})

describe("reads/utils/to-sorts :: toSorts :: edge", () => {
  test("given [no orderBy] should [return no sorts]", () => {
    deepStrictEqual(toSorts("todos", undefined, CALL), [])
  })
})

describe("reads/utils/to-sorts :: toSorts :: invalid", () => {
  test("given [a direction other than asc or desc] should [throw a KValidationError naming the column, the orderBy and the read]", () => {
    throws(() => toSorts("comments", { id: "desc; drop table todos" }, CALL), {
      name: "KValidationError",
      message:
        "@asd14/k/findMany: 'id' in the orderBy of 'todos.comments' must be 'asc' or 'desc', got 'desc; drop table todos'",
    })
  })
})
