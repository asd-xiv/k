// The examples of README.md, word for word, on the tables and rows of
// `example/`. Update both together

import { deepStrictEqual, rejects, strictEqual } from "node:assert"
import { afterEach, beforeEach, describe, test } from "node:test"

import { buildK, KNotFoundError, KValidationError } from "@asd14/k"
import type { KInstance, KQueryContext, Model } from "@asd14/k"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"

let k: KInstance<TestModels>

beforeEach(async () => {
  k = await buildTestK()
})

afterEach(() => k.db.destroy())

describe("README :: Features :: valid", () => {
  test("given [the nested read of Fully typed] should [return the todos Linus commented on, in 3 queries]", async () => {
    let queryCount = 0
    k.db.on("query", () => {
      queryCount += 1
    })

    const todos = await k.findMany("todos", {
      fields: ["id", "title"],
      where: { comments: { some: { author: { name: "Linus" } } } },
      orderBy: { created_at: "desc" },
      limit: 10,
      include: {
        comments: {
          fields: ["id", "body"],
          orderBy: { created_at: "desc" },
          limit: 3,
          include: { author: { fields: ["id", "name"] } },
        },
      },
    })

    deepStrictEqual(todos, [
      {
        id: 4,
        title: "Fix bug",
        comments: [
          { id: 7, body: "Fixed it", author: { id: 3, name: "Linus" } },
          { id: 6, body: "The login one", author: { id: 2, name: "Grace" } },
          { id: 5, body: "Which bug?", author: { id: 1, name: "Ada" } },
        ],
      },
      {
        id: 1,
        title: "Buy milk",
        comments: [
          { id: 3, body: "Spam", author: { id: 3, name: "Linus" } },
          { id: 2, body: "Yes, oat", author: { id: 1, name: "Ada" } },
          { id: 1, body: "Oat milk?", author: { id: 2, name: "Grace" } },
        ],
      },
    ])
    strictEqual(queryCount, 3)
  })

  test("given [the write of Zero data by default] should [return only the id of each row, and throw on an undefined owner]", async () => {
    const write = (params: { ownerId: number | undefined }) =>
      k.updateMany("todos", {
        where: { owner_id: params.ownerId },
        data: { status: "done" },
        fields: ["id"],
      })

    // The database returns updated rows in any order
    const updated = await write({ ownerId: 2 })

    deepStrictEqual(updated.map(({ id }) => id).toSorted(), [4, 5])
    await rejects(write({ ownerId: undefined }), KValidationError)
    strictEqual(await k.count("todos", { where: { status: "done" } }), 3)
  })

  test("given [the message of Complete and actionable errors] should [be the message of a findMany with a wrong orderBy]", async () => {
    await rejects(
      k.findMany("todos", {
        fields: ["id"],
        limit: 10,
        include: {
          comments: {
            fields: ["id", "body"],
            // @ts-expect-error -- the README quotes the message of this value
            orderBy: { created_at: "descending" },
            limit: 3,
          },
        },
      }),
      {
        message:
          "@asd14/k/findMany: 'created_at' in the orderBy of 'todos.comments' must be 'asc' or 'desc', got 'descending'",
      }
    )
  })
})

describe("README :: Quick Start :: valid", () => {
  test("given [the models and the read of the Quick Start] should [return the open todos of a user, each with its 2 newest comments]", async () => {
    const todosModel = {
      table: "todos",
      relations: {
        owner: { one: "users", on: ["owner_id", "id"] },
        comments: { many: "comments", on: ["id", "todo_id"] },
      },
    } satisfies Model<"todos">

    const commentsModel = {
      table: "comments",
      relations: {
        author: { one: "users", on: ["author_id", "id"] },
      },
    } satisfies Model<"comments">

    const quickK = buildK({
      db: k.db,
      models: [todosModel, commentsModel],
    })

    const todos = await quickK.findMany("todos", {
      fields: ["id", "title"],
      where: { owner_id: 1, status: "open" },
      orderBy: { created_at: "desc" },
      limit: 10,
      include: {
        comments: {
          fields: ["id", "body"],
          orderBy: { created_at: "desc" },
          limit: 2,
          include: { author: { fields: ["id", "name"] } },
        },
      },
    })

    deepStrictEqual(todos, [
      {
        id: 3,
        title: "Call mom",
        comments: [{ id: 4, body: "Say hi", author: { id: 2, name: "Grace" } }],
      },
      {
        id: 1,
        title: "Buy milk",
        comments: [
          { id: 3, body: "Spam", author: { id: 3, name: "Linus" } },
          { id: 2, body: "Yes, oat", author: { id: 1, name: "Ada" } },
        ],
      },
    ])
  })
})

describe("README :: How to :: valid", () => {
  test("given [Filter rows] should [return its result]", async () => {
    deepStrictEqual(
      await k.findMany("comments", {
        fields: ["id", "body"],
        where: {
          todo_id: [1, 4],
          parent_id: { not: null },
          created_at: { gte: "2026-01-04T11:30" },
        },
        limit: 10,
      }),
      [{ id: 7, body: "Fixed it" }]
    )
  })

  test("given [Filter rows by their relations] should [return its results]", async () => {
    deepStrictEqual(
      await k.findMany("todos", {
        fields: ["id"],
        where: { comments: { some: { author_id: 3, status: "approved" } } },
        limit: 10,
      }),
      [{ id: 4 }]
    )
    deepStrictEqual(
      await k.findMany("todos", {
        fields: ["id"],
        where: { comments: { some: { author: { name: "Linus" } } } },
        orderBy: { id: "asc" },
        limit: 10,
      }),
      [{ id: 1 }, { id: 4 }]
    )
    deepStrictEqual(
      await k.findMany("todos", {
        fields: ["id"],
        where: { comments: { none: { author_id: 3 } } },
        orderBy: { id: "asc" },
        limit: 10,
      }),
      [{ id: 2 }, { id: 3 }, { id: 5 }]
    )
  })

  test("given [Page through rows] should [return its results]", async () => {
    deepStrictEqual(
      await k.findMany("todos", {
        fields: ["id", "title"],
        orderBy: { created_at: "asc" },
        limit: 2,
        offset: 2,
      }),
      [
        { id: 3, title: "Call mom" },
        { id: 4, title: "Fix bug" },
      ]
    )
    deepStrictEqual(
      await k.findMany("users", {
        fields: ["id", "name"],
        orderBy: { id: "asc" },
        limit: Infinity,
      }),
      [
        { id: 1, name: "Ada" },
        { id: 2, name: "Grace" },
        { id: 3, name: "Linus" },
      ]
    )
  })

  test("given [Read one row] should [return its results]", async () => {
    strictEqual(
      await k.findOne("todos", {
        fields: ["id", "title"],
        where: { owner_id: 3 },
      }),
      undefined
    )
    deepStrictEqual(
      await k.getOne("todos", {
        fields: ["id", "title"],
        where: { id: 4 },
        include: { owner: { fields: ["id", "name"] } },
      }),
      { id: 4, title: "Fix bug", owner: { id: 2, name: "Grace" } }
    )
  })

  test("given [Insert, update and delete rows, in order] should [return their results]", async () => {
    deepStrictEqual(
      await k.create("todos", {
        data: {
          owner_id: 3,
          title: "Ship k",
          status: "open",
          created_at: "2026-02-01",
          meta: null,
        },
        fields: ["id", "title"],
      }),
      { id: 6, title: "Ship k" }
    )
    deepStrictEqual(
      await k.createMany("users", {
        data: [
          { name: "Alan", email: "alan@example.com" },
          { name: "Barbara", email: "barbara@example.com" },
        ],
        fields: ["id", "name"],
      }),
      [
        { id: 4, name: "Alan" },
        { id: 5, name: "Barbara" },
      ]
    )
    deepStrictEqual(
      await k.updateOne("todos", {
        where: { id: 2 },
        data: { status: "open" },
        fields: ["id", "status"],
      }),
      { id: 2, status: "open" }
    )

    await k.deleteOne("users", { where: { id: 5 } })

    deepStrictEqual(
      await k.updateMany("comments", {
        where: { status: "pending" },
        data: { status: "approved" },
        fields: ["id", "status"],
      }),
      [{ id: 3, status: "approved" }]
    )
    strictEqual(
      await k.deleteMany("comments", {
        where: { author: { name: "Linus" } },
      }),
      2
    )
  })

  test("given [Write in a transaction] should [commit both writes]", async () => {
    const todo = await k.transaction(async trx => {
      const created = await trx.create("todos", {
        data: {
          owner_id: 3,
          title: "Ship k",
          status: "open",
          created_at: "2026-02-01",
          meta: null,
        },
        fields: ["id"],
      })

      await trx.create("comments", {
        data: {
          todo_id: created.id,
          author_id: 3,
          parent_id: null,
          body: "On it",
          status: "approved",
          created_at: "2026-02-01T10:00",
        },
        fields: ["id"],
      })

      return created
    })

    deepStrictEqual(
      await k.findMany("comments", {
        fields: ["id", "body"],
        where: { todo_id: todo.id },
        limit: 10,
      }),
      [{ id: 8, body: "On it" }]
    )
  })

  test("given [Colocate each model with its feature] should [return the open todos of a user, also in a transaction]", async () => {
    /**
     * Find the open todos of a user, newest first, each with its 2 newest
     * comments and their authors
     */
    const findOpenTodos = (
      k: KInstance<TestModels>,
      { ownerId }: { ownerId: number }
    ) =>
      k.findMany("todos", {
        fields: ["id", "title"],
        where: { owner_id: ownerId, status: "open" },
        orderBy: { created_at: "desc" },
        limit: 10,
        include: {
          comments: {
            fields: ["id", "body"],
            orderBy: { created_at: "desc" },
            limit: 2,
            include: { author: { fields: ["id", "name"] } },
          },
        },
      })

    const expected = [
      {
        id: 3,
        title: "Call mom",
        comments: [{ id: 4, body: "Say hi", author: { id: 2, name: "Grace" } }],
      },
      {
        id: 1,
        title: "Buy milk",
        comments: [
          { id: 3, body: "Spam", author: { id: 3, name: "Linus" } },
          { id: 2, body: "Yes, oat", author: { id: 1, name: "Ada" } },
        ],
      },
    ]

    deepStrictEqual(await findOpenTodos(k, { ownerId: 1 }), expected)
    deepStrictEqual(
      await k.transaction(trx => findOpenTodos(trx, { ownerId: 1 })),
      expected
    )
  })

  test("given [Relate through a junction table] should [return its result]", async () => {
    const commentsModel = {
      table: "comments",
      relations: {
        tags: {
          many: "tags",
          via: { table: "comment_tags", on: ["comment_id", "tag_slug"] },
          on: ["id", "slug"],
        },
      },
    } satisfies Model<"comments">

    const tagsModel = {
      table: "tags",
      primaryKey: "slug",
    } satisfies Model<"tags">

    const documentK = buildK({
      db: k.db,
      models: [commentsModel, tagsModel],
    })

    deepStrictEqual(
      await documentK.findMany("comments", {
        fields: ["id", "body"],
        where: { todo_id: 4 },
        orderBy: { id: "asc" },
        limit: 10,
        include: {
          tags: {
            fields: ["slug", "name"],
            orderBy: { name: "asc" },
            limit: 5,
          },
        },
      }),
      [
        {
          id: 5,
          body: "Which bug?",
          tags: [
            { slug: "bug", name: "Bug" },
            { slug: "question", name: "Question" },
          ],
        },
        { id: 6, body: "The login one", tags: [{ slug: "bug", name: "Bug" }] },
        { id: 7, body: "Fixed it", tags: [] },
      ]
    )
  })

  test("given [Store JSON in a column] should [return its result]", async () => {
    const todosModel = {
      table: "todos",
      // node-postgres parses the jsonb it reads, but writes an array as a
      // Postgres array, which jsonb rejects. SQLite stores and returns text
      transforms: dialect => ({
        meta:
          dialect === "postgresql"
            ? { write: JSON.stringify }
            : { write: JSON.stringify, read: JSON.parse },
      }),
    } satisfies Model<"todos">

    const documentK = buildK({ db: k.db, models: [todosModel] })

    deepStrictEqual(
      await documentK.findOne("todos", {
        fields: ["id", "title", "meta"],
        where: { id: 3 },
      }),
      { id: 3, title: "Call mom", meta: { labels: ["family", "home"] } }
    )
  })

  test("given [Add relations to the rows of a knex query] should [return its result]", async () => {
    const rows = await k
      .db("todos")
      .select("id", "title")
      .where("title", "like", "%bug%")

    deepStrictEqual(
      await k.include("todos", {
        rows,
        include: {
          comments: {
            fields: ["id", "body"],
            orderBy: { id: "asc" },
            limit: 1,
          },
        },
      }),
      [{ id: 4, title: "Fix bug", comments: [{ id: 5, body: "Which bug?" }] }]
    )
  })

  test("given [Count rows] should [return its results]", async () => {
    strictEqual(await k.count("users"), 3)
    strictEqual(await k.count("comments", { where: { status: "pending" } }), 1)
    strictEqual(
      await k.exists("todos", {
        where: { comments: { some: { author_id: 3 } }, status: "done" },
      }),
      false
    )
  })

  test("given [Write many rows in batches, in order] should [log each batch, and delete the todos of the batch that succeeds]", async t => {
    const log = t.mock.method(console, "log", () => undefined)

    await k.updateMany("todos", {
      where: { status: "open" },
      data: { status: "done" },
      fields: ["id"],
      batch: {
        size: 2,
        onComplete: rows => {
          console.log(`Closed ${rows.length} todos`)
        },
      },
    })

    // Todos 1, 3 and 4 have comments, so the database rejects their delete
    strictEqual(
      await k.deleteMany("todos", {
        where: { status: "done" },
        batch: {
          size: 2,
          onError: (_error, ids) => {
            console.log(`Kept todos ${ids.join(", ")}`)
          },
        },
      }),
      1
    )

    deepStrictEqual(
      log.mock.calls.map(call => call.arguments),
      [
        ["Closed 2 todos"],
        ["Closed 2 todos"],
        ["Kept todos 1, 2"],
        ["Kept todos 3, 4"],
      ]
    )
  })

  test("given [Find rows by a primary key other than id] should [return its result]", async () => {
    const tagsModel = {
      table: "tags",
      primaryKey: "slug",
    } satisfies Model<"tags">

    const documentK = buildK({ db: k.db, models: [tagsModel] })

    deepStrictEqual(
      await documentK.updateOne("tags", {
        where: { slug: "bug" },
        data: { name: "Bugs" },
        fields: ["slug", "name"],
      }),
      { slug: "bug", name: "Bugs" }
    )
  })

  test("given [Time each query] should [log the k object of each query, with its duration]", async t => {
    const log = t.mock.method(console, "log", () => undefined)

    type QueryEvent = {
      __knexQueryUid: string
      queryContext?: { k?: KQueryContext }
    }

    const startTimes = new Map<string, number>()

    const logDuration = (_: unknown, query: QueryEvent) => {
      const startTime = startTimes.get(query.__knexQueryUid)
      startTimes.delete(query.__knexQueryUid)

      if (startTime !== undefined && query.queryContext?.k !== undefined) {
        console.log(query.queryContext.k, performance.now() - startTime)
      }
    }

    k.db.on("query", (query: QueryEvent) => {
      startTimes.set(query.__knexQueryUid, performance.now())
    })
    k.db.on("query-response", logDuration)
    k.db.on("query-error", logDuration)

    await k.findMany("todos", {
      label: "feed/list",
      fields: ["id", "title"],
      limit: 10,
      include: { comments: { fields: ["id", "body"], limit: 3 } },
    })

    deepStrictEqual(
      log.mock.calls.map(
        ({ arguments: [context, duration] }): [unknown, string] => [
          context,
          typeof duration,
        ]
      ),
      [
        [{ fn: "findMany", table: "todos", label: "feed/list" }, "number"],
        [
          {
            fn: "findMany",
            table: "todos",
            include: "comments",
            label: "feed/list",
          },
          "number",
        ],
      ]
    )
    strictEqual(startTimes.size, 0)
  })

  test("given [Handle errors] should [log the message of a KNotFoundError]", async t => {
    const log = t.mock.method(console, "log", () => undefined)

    try {
      await k.getOne("users", { fields: ["id", "name"], where: { id: 9 } })
    } catch (error) {
      if (!(error instanceof KNotFoundError)) throw error

      console.log(error.message)
    }

    deepStrictEqual(
      log.mock.calls.map(call => call.arguments),
      [["@asd14/k/getOne: no 'users' row matches the where { id: Number }"]]
    )
  })
})
