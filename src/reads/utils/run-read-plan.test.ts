import { deepStrictEqual } from "node:assert"
import { describe, test } from "node:test"

import { runIncludePlans, toRow } from "./run-read-plan.ts"
import { toIncludePlans } from "./to-read-plan.ts"
import { buildTestContext } from "#self/_test-utils/setup.ts"
import { toRuntimeModels } from "#self/context.ts"

const todo = { fields: ["title"], readers: {} }

const comments = {
  alias: "comments",
  sourceKey: "id",
  isMany: true,
  fields: ["body"],
  readers: {},
}

const owner = {
  alias: "owner",
  sourceKey: "owner_id",
  isMany: false,
  fields: ["name"],
  readers: {},
}

describe("reads/utils/run-read-plan :: toRow :: valid", () => {
  test("given [a many include] should [put the row's related rows under its name, in their order, without the link columns]", () => {
    deepStrictEqual(
      toRow(todo, { title: "Ship", id: 1 }, [
        {
          include: comments,
          rowsByLink: new Map([
            [
              "1",
              [
                { body: "b", todo_id: 1, klink: 1 },
                { body: "a", todo_id: 1, klink: 1 },
              ],
            ],
            ["2", [{ body: "c", todo_id: 2, klink: 2 }]],
          ]),
          includeReads: [],
        },
      ]),
      { title: "Ship", comments: [{ body: "b" }, { body: "a" }] }
    )
  })

  test("given [a one include] should [put the first related row under its name]", () => {
    deepStrictEqual(
      toRow(todo, { title: "Ship", owner_id: 7 }, [
        {
          include: owner,
          rowsByLink: new Map([
            [
              "7",
              [
                { name: "Ada", klink: 7 },
                { name: "Grace", klink: 7 },
              ],
            ],
          ]),
          includeReads: [],
        },
      ]),
      { title: "Ship", owner: { name: "Ada" } }
    )
  })

  test("given [a field with a read transform] should [transform it]", () => {
    deepStrictEqual(
      toRow(
        {
          fields: ["title"],
          readers: { title: (value: unknown) => String(value).toUpperCase() },
        },
        { title: "Ship" },
        []
      ),
      { title: "SHIP" }
    )
  })

  test("given [a related row with its own include] should [build it inside the related row]", () => {
    deepStrictEqual(
      toRow(todo, { title: "Ship", id: 1 }, [
        {
          include: comments,
          rowsByLink: new Map([["1", [{ body: "a", author_id: 7, klink: 1 }]]]),
          includeReads: [
            {
              include: { ...owner, alias: "author", sourceKey: "author_id" },
              rowsByLink: new Map([["7", [{ name: "Ada", klink: 7 }]]]),
              includeReads: [],
            },
          ],
        },
      ]),
      { title: "Ship", comments: [{ body: "a", author: { name: "Ada" } }] }
    )
  })
})

describe("reads/utils/run-read-plan :: toRow :: edge", () => {
  test("given [a column with the name of an Object method] should [keep its value]", () => {
    const row = { constructor: "Bob", toString: "text" }

    deepStrictEqual(
      toRow({ fields: ["constructor", "toString"], readers: {} }, row, []),
      row
    )
  })

  test("given [no related rows] should [put an empty array for a many include, null for a one]", () => {
    deepStrictEqual(
      toRow(todo, { title: "Ship", id: 1, owner_id: 7 }, [
        { include: comments, rowsByLink: new Map(), includeReads: [] },
        { include: owner, rowsByLink: new Map(), includeReads: [] },
      ]),
      { title: "Ship", comments: [], owner: null }
    )
  })

  test("given [a null link column, and a related row whose link is the text 'null'] should [put null]", () => {
    deepStrictEqual(
      toRow(todo, { title: "Ship", owner_id: null }, [
        {
          include: owner,
          rowsByLink: new Map([["null", [{ name: "Ada", klink: "null" }]]]),
          includeReads: [],
        },
      ]),
      { title: "Ship", owner: null }
    )
  })

  test("given [a link column read as a number] should [find the related rows under its string form]", () => {
    deepStrictEqual(
      toRow(todo, { title: "Ship", id: 1 }, [
        {
          include: comments,
          rowsByLink: new Map([["1", [{ body: "a", klink: 1 }]]]),
          includeReads: [],
        },
      ]),
      { title: "Ship", comments: [{ body: "a" }] }
    )
  })
})

describe("reads/utils/run-read-plan :: runIncludePlans :: edge", () => {
  test("given [rows that link by a buffer that is not text] should [give each row its own related rows]", async () => {
    const { db, dialect } = await buildTestContext({ isSeeded: false })
    const models = toRuntimeModels({
      dialect,
      models: [
        {
          table: "k_files",
          relations: { copies: { many: "k_files", on: ["hash", "hash"] } },
        },
      ],
    })
    const rows = [
      { id: 1, hash: Buffer.from([0x80]) },
      { id: 2, hash: Buffer.from([0x81]) },
    ]

    await db.schema.createTable("k_files", table => {
      table.integer("id")
      table.binary("hash")
    })

    try {
      await db("k_files").insert(rows)

      const plans = toIncludePlans(
        { db, dialect, models },
        "k_files",
        { copies: { fields: ["id"], limit: Infinity } },
        { fn: "include", table: "k_files" }
      )

      deepStrictEqual(await runIncludePlans(plans, rows, { fn: "include" }), [
        { ...rows[0], copies: [{ id: 1 }] },
        { ...rows[1], copies: [{ id: 2 }] },
      ])
    } finally {
      await db.schema.dropTable("k_files")
      await db.destroy()
    }
  })
})
