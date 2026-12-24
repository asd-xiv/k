import { deepStrictEqual, rejects, strictEqual } from "node:assert"
import { afterEach, beforeEach, describe, test } from "node:test"

import type { KInstance } from "./build-k.ts"
import { KNotFoundError } from "./k-error.ts"
import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"

let k: KInstance<TestModels>

beforeEach(async () => {
  k = await buildTestK()
})

afterEach(() => k.db.destroy())

const findTagSlugs = () => k.db("tags").orderBy("slug").pluck("slug")

describe("build-k :: transaction :: valid", () => {
  test("given [a callback that resolves] should [commit its writes, and return its value]", async () => {
    const value = await k.transaction(async trx => {
      await trx.create("tags", {
        data: { slug: "todo", name: "Todo" },
        fields: ["slug"],
      })

      return trx.count("tags")
    })

    strictEqual(value, 4)
    deepStrictEqual(await findTagSlugs(), ["bug", "idea", "question", "todo"])
  })

  test("given [a callback that throws] should [undo its writes, and throw]", async () => {
    await rejects(
      k.transaction(async trx => {
        await trx.create("tags", {
          data: { slug: "todo", name: "Todo" },
          fields: ["slug"],
        })
        await trx.getOne("tags", { fields: ["slug"], where: { slug: "x" } })
      }),
      KNotFoundError
    )
    deepStrictEqual(await findTagSlugs(), ["bug", "idea", "question"])
  })

  test("given [a transaction inside one that throws] should [undo only its own writes]", async () => {
    await k.transaction(async trx => {
      await trx.create("tags", {
        data: { slug: "todo", name: "Todo" },
        fields: ["slug"],
      })
      await rejects(
        trx.transaction(async nested => {
          await nested.deleteOne("tags", { where: { slug: "idea" } })
          throw new Error("Undo the delete")
        })
      )
    })

    deepStrictEqual(await findTagSlugs(), ["bug", "idea", "question", "todo"])
  })

  test("given [a query that fails in a transaction inside one, caught] should [keep the other writes]", async () => {
    await k.transaction(async trx => {
      await trx.create("tags", {
        data: { slug: "todo", name: "Todo" },
        fields: ["slug"],
      })
      await rejects(
        trx.transaction(nested =>
          nested.create("tags", {
            data: { slug: "bug", name: "Bug" },
            fields: ["slug"],
          })
        )
      )
    })

    deepStrictEqual(await findTagSlugs(), ["bug", "idea", "question", "todo"])
  })

  test("given [a callback] should [bind its k's db to the transaction]", async () => {
    await rejects(
      k.transaction(async trx => {
        await trx.db("tags").insert({ slug: "todo", name: "Todo" })
        throw new Error("Undo the insert")
      })
    )
    deepStrictEqual(await findTagSlugs(), ["bug", "idea", "question"])
  })
})
