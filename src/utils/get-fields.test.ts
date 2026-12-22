import { deepStrictEqual, throws } from "node:assert"
import { describe, test } from "node:test"

import { getFields } from "./get-fields.ts"

const CALL = { fn: "create", name: "todos" }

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
          /^@asd14\/k\/create: the fields of 'todos' must be an array of at least one column name, got /,
      })
    }
  })

  test("given [an empty array] should [throw a KValidationError that shows it got []]", () => {
    throws(() => getFields([], CALL), {
      name: "KValidationError",
      message: /got \[\]$/,
    })
  })
})
