import { deepStrictEqual, rejects } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK, findQueryContexts } from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"
import { KNotFoundError } from "#self/k-error.ts"

let k: KInstance<TestModels>

before(async () => {
  k = await buildTestK()
})

after(() => k.db.destroy())

describe("reads/get-one/get-one :: getOne :: valid", () => {
  test("given [a where that a row matches] should [return that row]", async () => {
    deepStrictEqual(
      await k.getOne("tags", {
        fields: ["name"],
        where: { slug: "bug" },
      }),
      { name: "Bug" }
    )
  })

  test("given [a label] should [name the call and the label on its query]", async () => {
    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.getOne("todos", {
          label: "todo/show",
          fields: ["id"],
          where: { id: 1 },
        })
      ),
      [{ fn: "getOne", table: "todos", label: "todo/show" }]
    )
  })
})

describe("reads/get-one/get-one :: getOne :: edge", () => {
  test("given [no where, and a table without rows] should [throw a KNotFoundError naming the where {}]", async () => {
    const empty = await buildTestK({ isSeeded: false })

    try {
      await rejects(empty.getOne("todos", { fields: ["id"] }), {
        name: "KNotFoundError",
        message: /matches the where \{\}$/,
      })
    } finally {
      await empty.db.destroy()
    }
  })
})

describe("reads/get-one/get-one :: getOne :: invalid", () => {
  test("given [no row matches] should [throw a KNotFoundError naming the table and the shape of the where]", async () => {
    await rejects(
      k.getOne("todos", { fields: ["id"], where: { owner_id: 3 } }),
      (error: unknown) =>
        error instanceof KNotFoundError &&
        error.message.includes(
          "'todos' row matches the where { owner_id: Number }"
        )
    )
  })
})
