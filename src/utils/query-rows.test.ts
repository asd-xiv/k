import { deepStrictEqual, rejects } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { Knex } from "knex"

import { queryRows } from "./query-rows.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import { KError } from "#self/k-error.ts"

let db: Knex

before(async () => {
  ;({ db } = await buildTestK({ isSeeded: false }))
})

after(() => db.destroy())

describe("utils/query-rows :: queryRows :: valid", () => {
  test("given [a query that returns rows] should [return them]", async () => {
    deepStrictEqual(
      await queryRows(
        db("users")
          .insert({ name: "Ada", email: "ada@example.com" })
          .returning("name")
      ),
      [{ name: "Ada" }]
    )
  })
})

describe("utils/query-rows :: queryRows :: invalid", () => {
  test("given [a query that returns a count] should [throw a KError]", async () => {
    await rejects(queryRows(db("users").where("id", 0).delete()), KError)
  })
})
