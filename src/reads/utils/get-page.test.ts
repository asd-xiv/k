import { deepStrictEqual, throws } from "node:assert"
import { describe, test } from "node:test"

import { getPage } from "./get-page.ts"

const CALL = { fn: "findMany", name: "todos.comments" }

describe("reads/utils/get-page :: getPage :: valid", () => {
  test("given [a count, or Infinity, and an offset that is a count] should [return them]", () => {
    deepStrictEqual(
      [
        getPage({ limit: 0, offset: 0 }, CALL),
        getPage({ limit: Infinity, offset: 3 }, CALL),
      ],
      [
        { limit: 0, offset: 0 },
        { limit: Infinity, offset: 3 },
      ]
    )
  })
})

describe("reads/utils/get-page :: getPage :: edge", () => {
  test("given [no offset] should [return an offset of 0]", () => {
    deepStrictEqual(getPage({ limit: 10 }, CALL), { limit: 10, offset: 0 })
  })

  test("given [the largest safe integer as limit and offset] should [return them]", () => {
    deepStrictEqual(
      getPage(
        { limit: Number.MAX_SAFE_INTEGER, offset: Number.MAX_SAFE_INTEGER },
        CALL
      ),
      { limit: Number.MAX_SAFE_INTEGER, offset: Number.MAX_SAFE_INTEGER }
    )
  })
})

describe("reads/utils/get-page :: getPage :: invalid", () => {
  test("given [no limit] should [throw a KValidationError naming the function, the limit of the read and what it got]", () => {
    throws(() => getPage({}, CALL), {
      name: "KValidationError",
      message:
        /^@asd14\/k\/findMany: the limit of 'todos\.comments' .*got Undefined$/,
    })
  })

  test("given [a limit that is not a count or Infinity, eg. above the largest safe integer] should [throw a KValidationError naming the limit and the value]", () => {
    for (const limit of [-1, 1.5, Number.NaN, -Infinity, 1e21]) {
      throws(() => getPage({ limit, offset: 0 }, CALL), {
        name: "KValidationError",
        message: new RegExp(
          `^@asd14/k/findMany: the limit of 'todos\\.comments' .*got ${String(limit).replace("+", "\\+")}$`
        ),
      })
    }
  })

  test("given [an offset that is not a count, eg. above the largest safe integer] should [throw a KValidationError naming the offset and the value]", () => {
    for (const offset of [-1, 1.5, Infinity, 1e21]) {
      throws(() => getPage({ limit: 1, offset }, CALL), {
        name: "KValidationError",
        message: new RegExp(
          `^@asd14/k/findMany: the offset of 'todos\\.comments' .*got ${String(offset).replace("+", "\\+")}$`
        ),
      })
    }
  })
})
