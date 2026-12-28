import { deepStrictEqual, throws } from "node:assert"
import { describe, test } from "node:test"

import { getFields } from "./get-fields.ts"

const CALL = { fn: "create", name: "todos", primaryKey: "id" }

describe("utils/get-fields :: getFields :: valid", () => {
  test("given [an array of column names] should [return it]", () => {
    deepStrictEqual(getFields(["id", "title"], CALL), ["id", "title"])
  })
})

describe("utils/get-fields :: getFields :: invalid", () => {
  test("given [no fields, an array with a value other than a string, or a string] should [throw a KValidationError naming the fields of the table]", () => {
    for (const input of [undefined, ["id", 1], "id"]) {
      throws(() => getFields(input, CALL), {
        name: "KValidationError",
        message:
          /^@asd14\/k\/create: the fields of 'todos' must be an array of column names, got /,
      })
    }
  })

  test("given [an array without the primary key, or an empty one] should [throw a KValidationError naming the key, and the columns it got]", () => {
    for (const [input, shown] of [
      [["title"], '["title"]'],
      [[], "[]"],
    ] as const) {
      throws(() => getFields(input, CALL), {
        name: "KValidationError",
        message: `@asd14/k/create: the fields of 'todos' must name the primary key 'id', got ${shown}`,
      })
    }
  })
})
