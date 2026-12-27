import { strictEqual, throws } from "node:assert"
import { describe, test } from "node:test"

import { getWhere } from "./get-where.ts"

const CALL = { fn: "count", name: "todos" }

describe("utils/get-where :: getWhere :: valid", () => {
  test("given [an object] should [return it]", () => {
    const where = { id: 1 }

    strictEqual(getWhere(where, CALL), where)
  })
})

describe("utils/get-where :: getWhere :: invalid", () => {
  test("given [a value other than a plain object] should [throw a KValidationError naming the table and the type it got]", () => {
    for (const [input, shape] of [
      [undefined, "Undefined"],
      [null, "Null"],
      [() => ({ id: 1 }), "Function"],
      [[{ id: 1 }], "Array"],
      ["id = 1", "String"],
    ] as const) {
      throws(() => getWhere(input, CALL), {
        name: "KValidationError",
        message: `@asd14/k/count: the where of 'todos' must be an object, got ${shape}`,
      })
    }
  })
})
