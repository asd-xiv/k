import { strictEqual, throws } from "node:assert"
import { describe, test } from "node:test"

import buildKnex from "knex"

import { getDialect } from "./get-dialect.ts"

describe("dialects/get-dialect :: getDialect :: valid", () => {
  test("given [the client of a supported database] should [return its dialect]", () => {
    strictEqual(
      getDialect(buildKnex({ client: "pg" }).client).name,
      "postgresql"
    )
    strictEqual(
      getDialect(
        buildKnex({
          client: "better-sqlite3",
          connection: { filename: ":memory:" },
          useNullAsDefault: true,
        }).client
      ).name,
      "sqlite3"
    )
  })
})

describe("dialects/get-dialect :: getDialect :: invalid", () => {
  test("given [the client of another database] should [throw a KValidationError naming the supported ones]", () => {
    throws(() => getDialect(buildKnex({ client: "redshift" }).client), {
      name: "KValidationError",
      message:
        "@asd14/k/buildK: the dialect of db must be 'postgresql' or 'sqlite3', got 'redshift'",
    })
  })

  test("given [a value that is not a client] should [throw a KValidationError]", () => {
    for (const input of [undefined, null, "pg", {}, { dialect: 1 }]) {
      throws(() => getDialect(input), {
        name: "KValidationError",
        message: "@asd14/k/buildK: db must be a knex instance",
      })
    }
  })
})
