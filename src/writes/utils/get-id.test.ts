import { strictEqual, throws } from "node:assert"
import { describe, test } from "node:test"

import { getId } from "./get-id.ts"
import { KValidationError } from "#self/k-error.ts"

const CALL = { fn: "updateOne", table: "tags" }

describe("writes/utils/get-id :: getId :: valid", () => {
  test("given [a where with only the primary key] should [return its value]", () => {
    strictEqual(getId("slug", { slug: "bug" }, CALL), "bug")
  })
})

describe("writes/utils/get-id :: getId :: invalid", () => {
  test("given [a where with another column] should [throw a KValidationError naming what it got]", () => {
    throws(() => getId("slug", { slug: "bug", name: "Bug" }, CALL), {
      name: "KValidationError",
      message: /got \{ slug: String, name: String \}$/,
    })
    throws(() => getId("slug", { name: "Bug" }, CALL), KValidationError)
  })

  test("given [an id that is not a string or a number] should [throw a KValidationError]", () => {
    throws(() => getId("slug", { slug: undefined }, CALL), KValidationError)
    throws(() => getId("slug", { slug: ["a", "b"] }, CALL), KValidationError)
  })
})
