import { doesNotThrow, throws } from "node:assert"
import { describe, test } from "node:test"

import { guardPage } from "./guard-page.ts"
import { KValidationError } from "#self/k-error.ts"

const CALL = { fn: "findMany" }

describe("find/utils/guard-page :: guardPage :: valid", () => {
  test("given [a count, or Infinity, and an offset that is a count] should [not throw]", () => {
    doesNotThrow(() => {
      guardPage({ limit: 0, offset: 0 }, CALL)
      guardPage({ limit: Infinity, offset: 3 }, CALL)
    })
  })
})

describe("find/utils/guard-page :: guardPage :: invalid", () => {
  test("given [a limit that is not a count or Infinity] should [throw a KValidationError]", () => {
    for (const limit of [-1, 1.5, Number.NaN, -Infinity]) {
      throws(() => {
        guardPage({ limit, offset: 0 }, CALL)
      }, KValidationError)
    }
  })

  test("given [an offset that is not a count] should [throw a KValidationError]", () => {
    for (const offset of [-1, 1.5, Infinity]) {
      throws(() => {
        guardPage({ limit: 1, offset }, CALL)
      }, KValidationError)
    }
  })
})
