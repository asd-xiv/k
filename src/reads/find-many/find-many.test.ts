import { deepStrictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import {
  buildKnex,
  buildTestK,
  findQueryContexts,
} from "#self/_test-utils/setup.ts"
import { buildK } from "#self/build-k.ts"
import type { KInstance } from "#self/build-k.ts"

let k: KInstance<TestModels>

before(async () => {
  k = await buildTestK()
})

after(() => k.db.destroy())

const toSnakeCase = (text: string): string =>
  text.replaceAll(/[A-Z]/g, letter => `_${letter.toLowerCase()}`)

const toCamelCaseKeys = (row: object): object =>
  Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key.replaceAll(/_([a-z])/g, (_, letter: string) => letter.toUpperCase()),
      value,
    ])
  )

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

  test("given [a limit of 0, or of Infinity with an offset] should [read no row, or each row after the offset]", async () => {
    const findIds = (page: { limit: number; offset?: number }) =>
      k.findMany("todos", { fields: ["id"], orderBy: { id: "asc" }, ...page })

    deepStrictEqual(await findIds({ limit: 0 }), [])
    deepStrictEqual(await findIds({ limit: Infinity, offset: 3 }), [
      { id: 4 },
      { id: 5 },
    ])
  })

  test("given [a knex config that renames the columns to camelCase] should [read the renamed columns, and find the related rows]", async () => {
    const db = buildKnex({
      wrapIdentifier: (value, wrap) => wrap(toSnakeCase(value)),
      postProcessResponse: (result: unknown) =>
        Array.isArray(result) ? result.map(toCamelCaseKeys) : result,
    })
    const camelK = buildK({
      db,
      // Tables does not declare k_notes
      models: [
        {
          table: "k_notes",
          relations: {
            parent: { one: "k_notes", on: ["parentId", "id"] },
            replies: { many: "k_notes", on: ["id", "parentId"] },
          },
        },
      ] as never,
    })

    try {
      await db.schema.createTable("k_notes", table => {
        table.integer("id")
        table.integer("parentId")
        table.string("body")
      })
      await db("k_notes").insert([
        { id: 1, parentId: null, body: "Which bug?" },
        { id: 2, parentId: 1, body: "The login one" },
        { id: 3, parentId: 2, body: "Fixed it" },
      ])

      deepStrictEqual(
        await camelK.findMany(
          "k_notes" as never,
          {
            fields: ["parentId"],
            where: { id: 2 },
            limit: 1,
            include: {
              parent: { fields: ["body"] },
              replies: { fields: ["body"], limit: 10 },
            },
          } as never
        ),
        [
          {
            parentId: 1,
            parent: { body: "Which bug?" },
            replies: [{ body: "Fixed it" }],
          },
        ]
      )
    } finally {
      await db.schema.dropTableIfExists("k_notes")
      await db.destroy()
    }
  })
})
