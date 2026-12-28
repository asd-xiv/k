import { strictEqual, throws } from "node:assert"
import { describe, test } from "node:test"

import { getId } from "./get-id.ts"
import { KValidationError } from "#self/k-error.ts"

const CALL = { fn: "updateOne", table: "tags" }

describe("writes/utils/get-id :: getId :: valid", () => {
  test("given [a where with only the primary key] should [return its value]", () => {
    strictEqual(getId("slug", { slug: "bug" }, CALL), "bug")
  })

  test("given [a bigint or a buffer] should [return it]", () => {
    const hash = Buffer.from("a")

    strictEqual(getId("id", { id: 1n }, CALL), 1n)
    strictEqual(getId("hash", { hash }, CALL), hash)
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

  test("given [an id that cannot name one row] should [throw a KValidationError naming the values it takes]", () => {
    for (const id of [undefined, null, ["a", "b"], { not: "a" }]) {
      throws(() => getId("slug", { slug: id }, CALL), {
        name: "KValidationError",
        message:
          /must name only the primary key 'slug', set to a string, number, boolean, bigint, Date or Buffer, got /,
      })
    }
  })
})
