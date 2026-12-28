import { deepStrictEqual, rejects, strictEqual } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK, findQueryContexts } from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"

let k: KInstance<TestModels>

before(async () => {
  k = await buildTestK()
})

after(() => k.db.destroy())

const findTodos = (ids: number[]) =>
  k.db("todos").select("id").whereIn("id", ids).orderBy("id")

describe("reads/include/include :: include :: valid", () => {
  test("given [rows any query read] should [attach their relations, and keep each column]", async () => {
    const todos = await k
      .db("todos")
      .select("id", "title")
      .whereIn("id", [3, 5])
      .orderBy("id")

    deepStrictEqual(
      await k.include("todos", {
        rows: todos,
        include: {
          comments: { fields: ["id", "body"], limit: 10 },
        },
      }),
      [
        { id: 3, title: "Call mom", comments: [{ id: 4, body: "Say hi" }] },
        { id: 5, title: "Review PR", comments: [] },
      ]
    )
  })

  test("given [a limit and an offset on a many relation] should [page the related rows of each row]", async () => {
    deepStrictEqual(
      await k.include("todos", {
        rows: await findTodos([1, 4]),
        include: {
          comments: {
            fields: ["id"],
            orderBy: { id: "desc" },
            limit: 1,
            offset: 1,
          },
        },
      }),
      [
        { id: 1, comments: [{ id: 2 }] },
        { id: 4, comments: [{ id: 6 }] },
      ]
    )
  })

  test("given [a where and a limit on an include] should [attach the first related rows that match]", async () => {
    deepStrictEqual(
      await k.include("todos", {
        rows: await findTodos([1]),
        include: {
          comments: {
            fields: ["id"],
            where: { status: "approved" },
            orderBy: { id: "desc" },
            limit: 1,
          },
        },
      }),
      [{ id: 1, comments: [{ id: 2 }] }]
    )
  })

  test("given [a where on a one relation] should [attach null when the related row does not match]", async () => {
    deepStrictEqual(
      await k.include("todos", {
        rows: [
          { id: 1, owner_id: 1 },
          { id: 4, owner_id: 2 },
        ],
        include: {
          owner: { fields: ["id", "name"], where: { name: "Grace" } },
        },
      }),
      [
        { id: 1, owner_id: 1, owner: null },
        { id: 4, owner_id: 2, owner: { id: 2, name: "Grace" } },
      ]
    )
  })

  test("given [nested includes] should [attach the relations of the related rows, with one query per relation per level]", async () => {
    const todos = await findTodos([1, 4])
    let count = 0
    const countQuery = () => {
      count += 1
    }

    k.db.on("query", countQuery)

    try {
      deepStrictEqual(
        await k.include("todos", {
          rows: todos,
          include: {
            comments: {
              fields: ["id", "body"],
              where: { parent_id: null },
              orderBy: { id: "asc" },
              limit: 10,
              include: {
                author: { fields: ["id", "name"] },
                replies: {
                  fields: ["id", "body"],
                  orderBy: { id: "asc" },
                  limit: 10,
                },
              },
            },
          },
        }),
        [
          {
            id: 1,
            comments: [
              {
                id: 1,
                body: "Oat milk?",
                author: { id: 2, name: "Grace" },
                replies: [{ id: 2, body: "Yes, oat" }],
              },
              {
                id: 3,
                body: "Spam",
                author: { id: 3, name: "Linus" },
                replies: [],
              },
            ],
          },
          {
            id: 4,
            comments: [
              {
                id: 5,
                body: "Which bug?",
                author: { id: 1, name: "Ada" },
                replies: [
                  { id: 6, body: "The login one" },
                  { id: 7, body: "Fixed it" },
                ],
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
      await k.include("comments", {
        rows: await k
          .db("comments")
          .select("id")
          .where("todo_id", 4)
          .orderBy("id"),
        include: {
          tags: {
            fields: ["slug", "name"],
            orderBy: { slug: "asc" },
            limit: 1,
          },
        },
      }),
      [
        { id: 5, tags: [{ slug: "bug", name: "Bug" }] },
        { id: 6, tags: [{ slug: "bug", name: "Bug" }] },
        { id: 7, tags: [] },
      ]
    )
  })

  test("given [relations to the same table] should [attach the related rows, not the row itself]", async () => {
    deepStrictEqual(
      await k.include("comments", {
        rows: await k
          .db("comments")
          .select("id", "parent_id")
          .whereIn("id", [2, 5])
          .orderBy("id"),
        include: {
          parent: { fields: ["id"] },
          replies: { fields: ["id"], orderBy: { id: "asc" }, limit: 10 },
        },
      }),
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
      await k.include("users", {
        rows: [{ id: 1 }],
        include: {
          todos: {
            fields: ["id", "meta"],
            orderBy: { id: "asc" },
            limit: Infinity,
          },
        },
      }),
      [
        {
          id: 1,
          todos: [
            { id: 1, meta: { labels: ["home"] } },
            { id: 2, meta: null },
            { id: 3, meta: { labels: ["family", "home"] } },
          ],
        },
      ]
    )
  })

  test("given [a label] should [name the call, the label and the include on each query]", async () => {
    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.include("users", {
          rows: [{ id: 1 }],
          include: { todos: { fields: ["id"], limit: 1 } },
          label: "user/show|todos",
        })
      ),
      [
        {
          fn: "include",
          table: "users",
          include: "todos",
          label: "user/show|todos",
        },
      ]
    )
  })
})

describe("reads/include/include :: include :: edge", () => {
  test("given [rows with a column that has a read transform] should [leave it as the rows have it]", async () => {
    const todos = await k.db("todos").select("owner_id", "meta").where("id", 4)

    deepStrictEqual(
      await k.include("todos", {
        rows: todos,
        include: { owner: { fields: ["id", "name"] } },
      }),
      todos.map(todo => ({ ...todo, owner: { id: 2, name: "Grace" } }))
    )
  })

  test("given [a row that is a class instance] should [attach its relations]", async () => {
    class Row {
      id = 3
    }

    deepStrictEqual(
      await k.include("todos", {
        rows: [new Row()],
        include: {
          comments: { fields: ["id", "body"], limit: 10 },
        },
      }),
      [{ id: 3, comments: [{ id: 4, body: "Say hi" }] }]
    )
  })

  test("given [an id read as a string, eg. a bigint of Postgres] should [attach the rows that link by the number]", async () => {
    deepStrictEqual(
      await k.include("todos", {
        // @ts-expect-error An id as node-postgres returns a bigint
        rows: [{ id: "3" }],
        include: { comments: { fields: ["id", "body"], limit: 10 } },
      }),
      [{ id: "3", comments: [{ id: 4, body: "Say hi" }] }]
    )
  })

  test("given [a limit on a one relation] should [ignore it, since a one relation has no page]", async () => {
    for (const limit of [0, -1]) {
      deepStrictEqual(
        await k.include("todos", {
          rows: [{ id: 4, owner_id: 2 }],
          // @ts-expect-error A limit from outside the types
          include: { owner: { fields: ["id", "name"], limit } },
        }),
        [{ id: 4, owner_id: 2, owner: { id: 2, name: "Grace" } }]
      )
    }
  })

  test("given [no rows] should [return an empty array]", async () => {
    deepStrictEqual(
      await k.include("todos", {
        rows: [],
        include: {
          comments: { fields: ["id"], limit: 10 },
        },
      }),
      []
    )
  })
})

describe("reads/include/include :: include :: invalid", () => {
  test("given [an include other than an object] should [throw a KValidationError naming the type it got]", async () => {
    await rejects(
      k.include("todos", {
        rows: [{ id: 1, owner_id: 1 }],
        include: null as never,
      }),
      {
        name: "KValidationError",
        message:
          "@asd14/k/include: the include of 'todos' must be an object, got Null",
      }
    )
  })

  test("given [rows without the column a relation links by] should [throw a KValidationError naming the column and the row]", async () => {
    const todos = await k.db("todos").select("title").where("id", 1)

    await rejects(
      k.include("todos", {
        // @ts-expect-error Rows without `id`
        rows: todos,
        include: { comments: { fields: ["id", "body"], limit: 10 } },
      }),
      {
        name: "KValidationError",
        message:
          /^@asd14\/k\/include: 'todos\.comments' links by 'id', .*got Undefined in rows\[0\]$/,
      }
    )
  })

  test("given [a row that links by a value no query takes] should [throw a KValidationError naming the column, not a where]", async () => {
    await rejects(
      k.include("todos", {
        // @ts-expect-error An id from outside the types
        rows: [{ id: 1 }, { id: { gt: 1 } }],
        include: { comments: { fields: ["id", "body"], limit: 10 } },
      }),
      {
        name: "KValidationError",
        message:
          /^@asd14\/k\/include: 'todos\.comments' links by 'id', .*got \{ gt: Number \} in rows\[1\]$/,
      }
    )
  })
})
