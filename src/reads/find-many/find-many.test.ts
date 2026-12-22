import { deepStrictEqual, rejects } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK, findQueryContexts } from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"
import { KValidationError } from "#self/k-error.ts"

let k: KInstance<TestModels>

before(async () => {
  k = await buildTestK()
})

after(() => k.db.destroy())

describe("reads/find-many/find-many :: findMany :: valid", () => {
  test("given [fields and a limit of Infinity] should [read every row, with only those fields]", async () => {
    deepStrictEqual(
      await k.findMany("users", {
        fields: ["name"],
        orderBy: { id: "asc" },
        limit: Infinity,
      }),
      [{ name: "Ada" }, { name: "Grace" }, { name: "Linus" }]
    )
  })

  test("given [where, orderBy, limit and offset] should [read that page]", async () => {
    deepStrictEqual(
      await k.findMany("todos", {
        fields: ["id"],
        where: { status: "open" },
        orderBy: { owner_id: "desc", created_at: "asc" },
        limit: 2,
        offset: 1,
      }),
      [{ id: 5 }, { id: 1 }]
    )
  })

  test("given [an include] should [attach it, without the link column it selected]", async () => {
    deepStrictEqual(
      await k.findMany("todos", {
        fields: ["title"],
        where: { id: 3 },
        limit: 1,
        include: { comments: { fields: ["body"], limit: 10 } },
      }),
      [{ title: "Call mom", comments: [{ body: "Say hi" }] }]
    )
  })

  test("given [a column with a read transform] should [transform it]", async () => {
    deepStrictEqual(
      await k.findMany("todos", {
        fields: ["meta"],
        where: { id: [1, 2] },
        orderBy: { id: "asc" },
        limit: 2,
      }),
      [{ meta: { labels: ["home"] } }, { meta: null }]
    )
  })

  test("given [a label] should [put the call and the label in its query]", async () => {
    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.findMany("todos", { label: "feed/list", fields: ["id"], limit: 10 })
      ),
      [{ fn: "findMany", table: "todos", label: "feed/list" }]
    )
  })
})

describe("reads/find-many/find-many :: findMany :: edge", () => {
  test("given [the link column in fields] should [keep it in the rows]", async () => {
    deepStrictEqual(
      await k.findMany("todos", {
        fields: ["id", "owner_id"],
        where: { id: 4 },
        limit: 1,
        include: { owner: { fields: ["name"] } },
      }),
      [{ id: 4, owner_id: 2, owner: { name: "Grace" } }]
    )
  })
})

describe("reads/find-many/find-many :: findMany :: invalid", () => {
  test("given [a limit that is not a count] should [throw a KValidationError]", async () => {
    await rejects(
      k.findMany("users", { fields: ["id"], limit: -1 }),
      KValidationError
    )
  })
})
