import { deepStrictEqual } from "node:assert"
import { describe, test } from "node:test"

import { attachRelated } from "./attach-related.ts"

describe("find/utils/attach-related :: attachRelated :: valid", () => {
  test("given [a many relation] should [attach each parent's rows as an array, in their order]", () => {
    deepStrictEqual(
      attachRelated(
        [{ id: 1 }, { id: 2 }],
        [
          { body: "b", k_link: 1 },
          { body: "c", k_link: 2 },
          { body: "a", k_link: 1 },
        ],
        { alias: "comments", sourceKey: "id", isMany: true }
      ),
      [
        { id: 1, comments: [{ body: "b" }, { body: "a" }] },
        { id: 2, comments: [{ body: "c" }] },
      ]
    )
  })

  test("given [a one relation] should [attach the first row]", () => {
    deepStrictEqual(
      attachRelated([{ owner_id: 7 }], [{ name: "Ada", k_link: 7 }], {
        alias: "owner",
        sourceKey: "owner_id",
        isMany: false,
      }),
      [{ owner_id: 7, owner: { name: "Ada" } }]
    )
  })
})

describe("find/utils/attach-related :: attachRelated :: edge", () => {
  test("given [a parent without related rows] should [attach an empty array for many, null for one]", () => {
    deepStrictEqual(
      attachRelated([{ id: 1 }], [], {
        alias: "comments",
        sourceKey: "id",
        isMany: true,
      }),
      [{ id: 1, comments: [] }]
    )
    deepStrictEqual(
      attachRelated([{ owner_id: 7 }], [], {
        alias: "owner",
        sourceKey: "owner_id",
        isMany: false,
      }),
      [{ owner_id: 7, owner: null }]
    )
  })

  test("given [a parent with a null key] should [attach nothing, even to a related row with a null link]", () => {
    deepStrictEqual(
      attachRelated([{ id: 1, parent_id: null }], [{ k_link: null }], {
        alias: "parent",
        sourceKey: "parent_id",
        isMany: false,
      }),
      [{ id: 1, parent_id: null, parent: null }]
    )
  })

  test("given [a link read as a string, eg. a bigint from node-postgres] should [match a parent key read as a number]", () => {
    deepStrictEqual(
      attachRelated([{ id: 1 }], [{ body: "a", k_link: "1" }], {
        alias: "comments",
        sourceKey: "id",
        isMany: true,
      }),
      [{ id: 1, comments: [{ body: "a" }] }]
    )
  })
})
