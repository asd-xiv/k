import { deepStrictEqual } from "node:assert"
import { describe, test } from "node:test"

import { toRow } from "./run-read-plan.ts"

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
                { body: "b", todo_id: 1, k_link: 1 },
                { body: "a", todo_id: 1, k_link: 1 },
              ],
            ],
            ["2", [{ body: "c", todo_id: 2, k_link: 2 }]],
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
                { name: "Ada", k_link: 7 },
                { name: "Grace", k_link: 7 },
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
          rowsByLink: new Map([
            ["1", [{ body: "a", author_id: 7, k_link: 1 }]],
          ]),
          includeReads: [
            {
              include: { ...owner, alias: "author", sourceKey: "author_id" },
              rowsByLink: new Map([["7", [{ name: "Ada", k_link: 7 }]]]),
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
          rowsByLink: new Map([["null", [{ name: "Ada", k_link: "null" }]]]),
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
          rowsByLink: new Map([["1", [{ body: "a", k_link: 1 }]]]),
          includeReads: [],
        },
      ]),
      { title: "Ship", comments: [{ body: "a" }] }
    )
  })
})
