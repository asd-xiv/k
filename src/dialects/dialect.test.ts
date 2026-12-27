import { strictEqual, throws } from "node:assert"
import { describe, test } from "node:test"

import { getDialect } from "./dialect.ts"

describe("dialects/dialect :: getDialect :: valid", () => {
  test("given [the name of a supported database] should [return its dialect]", () => {
    strictEqual(getDialect("postgresql").name, "postgresql")
    strictEqual(getDialect("sqlite3").name, "sqlite3")
  })
})

describe("dialects/dialect :: getDialect :: invalid", () => {
  test("given [another database] should [throw a KValidationError naming the supported ones]", () => {
    throws(() => getDialect("redshift"), {
      name: "KValidationError",
      message:
        "@asd14/k/buildK: the dialect of db must be 'postgresql' or 'sqlite3', got 'redshift'",
    })
  })
})
