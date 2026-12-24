import { deepStrictEqual, ok, rejects } from "node:assert"
import { afterEach, beforeEach, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"
import { KError } from "#self/k-error.ts"

let k: KInstance<TestModels>

beforeEach(async () => {
  k = await buildTestK()
})

afterEach(() => k.db.destroy())

const findTagSlugs = () => k.db("tags").orderBy("slug").pluck("slug")

const TODO = { data: { slug: "todo", name: "Todo" }, fields: ["slug"] } as const
const BUG = { data: { slug: "bug", name: "Bug" }, fields: ["slug"] } as const

describe("build-k :: transaction :: invalid", () => {
  test("given [a callback that catches a failed query] should [undo its writes, and throw a KError with the query's error as its cause]", async () => {
    let queryError: unknown

    await rejects(
      k.transaction(async trx => {
        await trx.create("tags", { ...TODO })

        try {
          await trx.create("tags", { ...BUG })
        } catch (error) {
          queryError = error
        }
      }),
      (error: unknown) => {
        ok(error instanceof KError)
        deepStrictEqual(error.cause, queryError)
        ok(error.message.startsWith("@asd14/k/transaction: "))

        return true
      }
    )
    deepStrictEqual(await findTagSlugs(), ["bug", "idea", "question"])
  })

  test("given [a nested callback that catches a failed query] should [undo only the nested writes]", async () => {
    await k.transaction(async trx => {
      await trx.create("tags", { ...TODO })
      await rejects(
        trx.transaction(async nested => {
          await nested.deleteOne("tags", { where: { slug: "idea" } })
          await rejects(nested.create("tags", { ...BUG }))
        }),
        KError
      )
    })

    deepStrictEqual(await findTagSlugs(), ["bug", "idea", "question", "todo"])
  })
})
