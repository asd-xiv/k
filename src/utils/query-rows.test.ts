import { deepStrictEqual, rejects } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { Knex } from "knex"

import { queryRows } from "./query-rows.ts"
import {
  buildKnex,
  buildTestK,
  findQueryContexts,
} from "#self/_test-utils/setup.ts"

const CALL = { fn: "findMany", table: "users" }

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
          .returning("name"),
        CALL
      ),
      [{ name: "Ada" }]
    )
  })

  test("given [a call] should [put it in the queryContext of the query]", async () => {
    const call = {
      fn: "findMany",
      table: "users",
      include: "comments.author",
      label: "feed/list",
    }

    deepStrictEqual(
      await findQueryContexts(db, () =>
        queryRows(db("users").select("id"), call)
      ),
      [call]
    )
  })
})

describe("utils/query-rows :: queryRows :: invalid", () => {
  test("given [a query that returns a count] should [throw a KError naming the function and what knex returned]", async () => {
    await rejects(queryRows(db("users").where("id", 0).delete(), CALL), {
      name: "KError",
      message:
        /^@asd14\/k\/findMany: knex must return the rows as an array of plain objects, got Number\./,
    })
  })

  test("given [a postProcessResponse that returns class instances] should [throw a KError naming their class]", async () => {
    class User {
      readonly name: unknown

      constructor(row: { name?: unknown }) {
        this.name = row.name
      }
    }
    const classKnex = buildKnex({
      postProcessResponse: (result: unknown) =>
        Array.isArray(result)
          ? result.map((row: { name?: unknown }) => new User(row))
          : result,
    })

    try {
      await rejects(
        queryRows(classKnex.select(classKnex.raw("'Ada' as name")), CALL),
        {
          name: "KError",
          message: /got Array of User\./,
        }
      )
    } finally {
      await classKnex.destroy()
    }
  })
})
