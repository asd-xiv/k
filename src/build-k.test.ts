import { deepStrictEqual, rejects, strictEqual, throws } from "node:assert"
import { afterEach, beforeEach, describe, test } from "node:test"

import buildKnex from "knex"

import { buildK } from "./build-k.ts"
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

describe("build-k :: buildK :: invalid", () => {
  test("given [a db that is not a knex instance] should [throw a KValidationError naming the shape it got]", () => {
    for (const [db, shape] of [
      [undefined, "Undefined"],
      [{ client: "pg" }, "{ client: String }"],
      [buildKnex, "Function"],
    ] as const) {
      throws(() => buildK({ db: db as never }), {
        name: "KValidationError",
        message: `@asd14/k/buildK: db must be a knex instance, got ${shape}`,
      })
    }
  })
})

// If k ignored a wrong `where`, the query would match every row, so test each
// function that takes one
describe("build-k :: where :: invalid", () => {
  test("given [a where that is not an object, or a column set to undefined or to no operator] should [throw a KValidationError in each function, and write nothing]", async () => {
    const fields = ["slug"] as const
    const data = { name: "All" }

    for (const input of [
      null,
      () => ({ slug: "bug" }),
      { slug: {} },
      { slug: undefined },
    ]) {
      const where = input as never

      for (const call of [
        () => k.findMany("tags", { fields, where, limit: 10 }),
        () => k.findOne("tags", { fields, where }),
        () => k.getOne("tags", { fields, where }),
        () =>
          k.include("comments", {
            rows: [{ id: 1 }],
            include: {
              tags: { fields, where, limit: 10 },
            },
          }),
        () => k.count("tags", { where }),
        () => k.exists("tags", { where }),
        () => k.updateOne("tags", { where, data, fields }),
        () => k.updateMany("tags", { where, data, fields }),
        () => k.deleteOne("tags", { where }),
        () => k.deleteMany("tags", { where }),
      ]) {
        await rejects(call, {
          name: "KValidationError",
          message: /the where of '(comments\.)?tags' /,
        })
      }
    }

    deepStrictEqual(await k.db("tags").orderBy("slug").pluck("name"), [
      "Bug",
      "Idea",
      "Question",
    ])
  })

  test("given [no where] should [throw a KValidationError in each function that requires one, and write nothing]", async () => {
    const fields = ["slug"] as const
    const data = { name: "All" }
    const where = undefined as never

    for (const call of [
      () => k.exists("tags", { where }),
      () => k.updateOne("tags", { where, data, fields }),
      () => k.updateMany("tags", { where, data, fields }),
      () => k.deleteOne("tags", { where }),
      () => k.deleteMany("tags", { where }),
    ]) {
      await rejects(call, {
        name: "KValidationError",
        message: /the where of 'tags' must be an object, got Undefined$/,
      })
    }

    deepStrictEqual(await k.db("tags").orderBy("slug").pluck("name"), [
      "Bug",
      "Idea",
      "Question",
    ])
  })
})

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
          strictEqual(await nested.count("tags"), 3)
          throw new Error("Undo the delete")
        }),
        { message: "Undo the delete" }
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
        strictEqual(await trx.count("tags"), 4)
        throw new Error("Undo the insert")
      }),
      { message: "Undo the insert" }
    )
    deepStrictEqual(await findTagSlugs(), ["bug", "idea", "question"])
  })
})

describe("build-k :: transaction :: invalid", () => {
  test("given [a behavior the database does not have] should [reject with a KValidationError, and write nothing]", async () => {
    await rejects(
      k.transaction(
        trx =>
          trx.create("tags", {
            data: { slug: "todo", name: "Todo" },
            fields: ["slug"],
          }),
        { behavior: "immediat" as never }
      ),
      { name: "KValidationError" }
    )
    deepStrictEqual(await findTagSlugs(), ["bug", "idea", "question"])
  })
})
