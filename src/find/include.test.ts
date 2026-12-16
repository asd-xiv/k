import { deepStrictEqual, rejects, strictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import type { K } from "#self/build-k.ts"
import { KValidationError } from "#self/k-error.ts"

let k: K<TestModels>

before(async () => {
  k = await buildTestK()
})

after(() => k.db.destroy())

const findTodos = (ids: number[]) =>
  k.db("todos").select("id").whereIn("id", ids).orderBy("id")

describe("find/include :: include :: valid", () => {
  test("given [rows any query read] should [attach their relations, and keep each column]", async () => {
    const todos = await k
      .db("todos")
      .select("id", "title")
      .whereIn("id", [3, 5])
      .orderBy("id")

    deepStrictEqual(
      await k.include("todos", todos, {
        comments: { fields: ["body"], limit: 10 },
      }),
      [
        { id: 3, title: "Call mom", comments: [{ body: "Say hi" }] },
        { id: 5, title: "Review PR", comments: [] },
      ]
    )
  })

  test("given [a limit and an offset on a many relation] should [page the related rows of each row]", async () => {
    deepStrictEqual(
      await k.include("todos", await findTodos([1, 4]), {
        comments: {
          fields: ["id"],
          orderBy: { id: "desc" },
          limit: 1,
          offset: 1,
        },
      }),
      [
        { id: 1, comments: [{ id: 2 }] },
        { id: 4, comments: [{ id: 6 }] },
      ]
    )
  })

  test("given [a where on an include] should [attach only the related rows that match]", async () => {
    deepStrictEqual(
      await k.include("todos", await findTodos([1]), {
        comments: {
          fields: ["id"],
          where: { status: "approved" },
          orderBy: { id: "asc" },
          limit: 10,
        },
      }),
      [{ id: 1, comments: [{ id: 1 }, { id: 2 }] }]
    )
  })

  test("given [nested includes] should [attach the relations of the related rows, with one query per relation per level]", async () => {
    const todos = await findTodos([4])
    let count = 0
    const countQuery = () => {
      count += 1
    }

    k.db.on("query", countQuery)

    try {
      deepStrictEqual(
        await k.include("todos", todos, {
          comments: {
            fields: ["body"],
            where: { parent_id: null },
            limit: 10,
            include: {
              author: { fields: ["name"] },
              replies: {
                fields: ["body"],
                orderBy: { id: "asc" },
                limit: 10,
              },
            },
          },
        }),
        [
          {
            id: 4,
            comments: [
              {
                body: "Which bug?",
                author: { name: "Ada" },
                replies: [{ body: "The login one" }, { body: "Fixed it" }],
              },
            ],
          },
        ]
      )
    } finally {
      k.db.off("query", countQuery)
    }

    strictEqual(count, 3)
  })

  test("given [a relation through a junction] should [attach the related rows through it]", async () => {
    deepStrictEqual(
      await k.include(
        "comments",
        await k.db("comments").select("id").where("todo_id", 4).orderBy("id"),
        { tags: { fields: ["name"], orderBy: { slug: "asc" }, limit: 1 } }
      ),
      [
        { id: 5, tags: [{ name: "Bug" }] },
        { id: 6, tags: [{ name: "Bug" }] },
        { id: 7, tags: [] },
      ]
    )
  })

  test("given [relations to the same table] should [attach the related rows, not the row itself]", async () => {
    deepStrictEqual(
      await k.include(
        "comments",
        await k
          .db("comments")
          .select("id", "parent_id")
          .whereIn("id", [2, 5])
          .orderBy("id"),
        {
          parent: { fields: ["id"] },
          replies: { fields: ["id"], orderBy: { id: "asc" }, limit: 10 },
        }
      ),
      [
        { id: 2, parent_id: 1, parent: { id: 1 }, replies: [] },
        {
          id: 5,
          parent_id: null,
          parent: null,
          replies: [{ id: 6 }, { id: 7 }],
        },
      ]
    )
  })

  test("given [a related table with a read transform] should [transform the related rows]", async () => {
    deepStrictEqual(
      await k.include("users", [{ id: 1 }], {
        todos: { fields: ["meta"], orderBy: { id: "asc" }, limit: Infinity },
      }),
      [
        {
          id: 1,
          todos: [
            { meta: { labels: ["home"] } },
            { meta: null },
            { meta: { labels: ["family", "home"] } },
          ],
        },
      ]
    )
  })
})

describe("find/include :: include :: edge", () => {
  test("given [rows with a column that has a read transform] should [leave it as the rows have it]", async () => {
    const todos = await k.db("todos").select("owner_id", "meta").where("id", 4)

    deepStrictEqual(
      await k.include("todos", todos, { owner: { fields: ["name"] } }),
      todos.map(todo => ({ ...todo, owner: { name: "Grace" } }))
    )
  })

  test("given [no rows] should [return an empty array]", async () => {
    deepStrictEqual(
      await k.include("todos", [], {
        comments: { fields: ["id"], limit: 10 },
      }),
      []
    )
  })
})

describe("find/include :: include :: invalid", () => {
  test("given [rows without the column a relation links by] should [throw a KValidationError]", async () => {
    const todos = await k.db("todos").select("title").where("id", 1)

    await rejects(
      // @ts-expect-error Rows without `id`
      k.include("todos", todos, { comments: { fields: ["body"], limit: 10 } }),
      KValidationError
    )
  })

  test("given [a relation the model lacks] should [throw a KValidationError naming the relations it has]", async () => {
    await rejects(
      k.include("users", [{ id: 1 }], {
        // @ts-expect-error A relation from outside the types
        comments: { fields: ["id"], limit: 1 },
      }),
      {
        name: "KValidationError",
        message: /no relation 'comments'\. Its relations: todos$/,
      }
    )
    await rejects(
      k.include("tags", [{ slug: "bug" }], {
        // @ts-expect-error A relation from outside the types
        comments: { fields: ["id"], limit: 1 },
      }),
      {
        name: "KValidationError",
        message: /no relation 'comments'\. It has none$/,
      }
    )
  })

  test("given [an include without fields] should [throw a KValidationError naming what it got]", async () => {
    await rejects(
      // @ts-expect-error An include from outside the types
      k.include("users", [{ id: 1 }], { todos: { limit: 1 } }),
      { name: "KValidationError", message: /got \{ limit: Number \}$/ }
    )
  })

  test("given [an include with a limit that is not a count] should [throw a KValidationError]", async () => {
    await rejects(
      k.include("users", [{ id: 1 }], { todos: { fields: ["id"], limit: -1 } }),
      KValidationError
    )
  })
})
