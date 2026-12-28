import { deepStrictEqual, ok, throws } from "node:assert"
import { after, before, describe, test } from "node:test"

import { applyWhere } from "./apply-where.ts"
import { queryRows } from "./query-rows.ts"
import { buildTestContext } from "#self/_test-utils/setup.ts"
import { toRuntimeModels } from "#self/context.ts"
import type { Context } from "#self/context.ts"

let context: Context

before(async () => {
  context = await buildTestContext()
})

after(() => context.db.destroy())

const CALL = { fn: "findMany" }

const matchIds = async (table: string, where: object) => {
  const query = context.db(table).select(`${table}.id`).orderBy(`${table}.id`)
  const rows = await queryRows(
    applyWhere(context, query, table, where, { ...CALL, name: table }),
    { ...CALL, table }
  )

  return rows.map(row => row["id"])
}

describe("utils/apply-where :: applyWhere :: valid", () => {
  test("given [a column set to a value] should [match by =]", async () => {
    deepStrictEqual(await matchIds("comments", { todo_id: 4 }), [5, 6, 7])
  })

  test("given [a column set to an array] should [match by IN]", async () => {
    deepStrictEqual(
      await matchIds("comments", { todo_id: [1, 3] }),
      [1, 2, 3, 4]
    )
  })

  test("given [a column set to null] should [match IS NULL]", async () => {
    deepStrictEqual(
      await matchIds("comments", { parent_id: null }),
      [1, 3, 4, 5]
    )
  })

  test("given [operators] should [match all of them]", async () => {
    deepStrictEqual(
      await matchIds("comments", { id: { gt: 2, lte: 4 } }),
      [3, 4]
    )
    deepStrictEqual(await matchIds("comments", { id: { gte: 6 } }), [6, 7])
    deepStrictEqual(await matchIds("comments", { id: { lt: 2 } }), [1])
  })

  test("given [not] should [match by <>, NOT IN on an array, IS NOT NULL on null]", async () => {
    deepStrictEqual(
      await matchIds("comments", { todo_id: { not: 1 } }),
      [4, 5, 6, 7]
    )
    deepStrictEqual(
      await matchIds("comments", { todo_id: { not: [1, 4] } }),
      [4]
    )
    deepStrictEqual(
      await matchIds("comments", { parent_id: { not: null } }),
      [2, 6, 7]
    )
  })

  test("given [columns of the table] should [match all of them]", async () => {
    deepStrictEqual(
      await matchIds("todos", { owner_id: 1, status: "open" }),
      [1, 3]
    )
  })

  test("given [some on a many relation] should [keep the rows that have a related row that matches]", async () => {
    deepStrictEqual(
      await matchIds("todos", { comments: { some: { author_id: 3 } } }),
      [1, 4]
    )
    deepStrictEqual(
      await matchIds("todos", { comments: { some: {} } }),
      [1, 3, 4]
    )
  })

  test("given [none on a many relation] should [keep the rows without a related row that matches]", async () => {
    deepStrictEqual(
      await matchIds("todos", { comments: { none: { author_id: 3 } } }),
      [2, 3, 5]
    )
    deepStrictEqual(await matchIds("todos", { comments: { none: {} } }), [2, 5])
  })

  test("given [two columns in one relation filter] should [match both on the same related row]", async () => {
    deepStrictEqual(
      await matchIds("todos", {
        comments: { some: { author_id: 3, status: "approved" } },
      }),
      [4]
    )
  })

  test("given [a filter of a one relation] should [match the related row]", async () => {
    deepStrictEqual(
      await matchIds("todos", { owner: { name: "Grace" } }),
      [4, 5]
    )
  })

  test("given [a filter of a relation through a junction] should [match through it]", async () => {
    deepStrictEqual(
      await matchIds("comments", { tags: { some: { slug: "bug" } } }),
      [5, 6]
    )
    deepStrictEqual(
      await matchIds("comments", { tags: { none: {} } }),
      [2, 3, 4, 7]
    )
  })

  test("given [a filter of a relation to the same table] should [match the related row, not the row itself]", async () => {
    deepStrictEqual(
      await matchIds("comments", { replies: { some: { author_id: 3 } } }),
      [5]
    )
  })

  test("given [a relation filter inside a relation filter] should [match at each depth]", async () => {
    deepStrictEqual(
      await matchIds("todos", {
        comments: { some: { author: { name: "Linus" } } },
      }),
      [1, 4]
    )
  })

  test("given [the same relation at two depths] should [match each depth on its own rows]", async () => {
    deepStrictEqual(
      await matchIds("comments", { parent: { parent: null } }),
      [2, 6, 7]
    )
  })

  test("given [long relation names at three depths] should [match each depth on its own rows]", async () => {
    // Postgres cuts a name at 63 bytes, so the aliases of two depths must
    // differ within them
    const models = toRuntimeModels({
      dialect: context.dialect,
      models: [
        {
          table: "comments",
          relations: {
            the_comment_this_one_replies_to: {
              one: "comments",
              on: ["parent_id", "id"],
            },
            the_comments_that_reply_to_this_one: {
              many: "comments",
              on: ["id", "parent_id"],
            },
          },
        },
      ],
    })
    const query = context.db("comments").select("comments.id")
    const where = {
      the_comments_that_reply_to_this_one: {
        some: {
          the_comment_this_one_replies_to: {
            the_comments_that_reply_to_this_one: { some: { author_id: 3 } },
          },
        },
      },
    }

    deepStrictEqual(
      await queryRows(
        applyWhere({ ...context, models }, query, "comments", where, {
          ...CALL,
          name: "comments",
        }),
        { ...CALL, table: "comments" }
      ),
      [{ id: 5 }]
    )
  })

  test("given [a Date, a boolean, a bigint or a Buffer] should [match the rows that have it]", async () => {
    const at = new Date("2026-01-02")
    const bytes = Buffer.from([0x81])

    await context.db.schema.dropTableIfExists("k_values")
    await context.db.schema.createTable("k_values", table => {
      table.integer("id")
      table.timestamp("at")
      table.boolean("is_on")
      table.bigInteger("size")
      table.binary("bytes")
    })

    try {
      await context.db("k_values").insert([
        {
          id: 1,
          at: new Date("2026-01-01"),
          is_on: false,
          size: 1n,
          bytes: Buffer.from([0x80]),
        },
        { id: 2, at, is_on: true, size: 2n, bytes },
      ])

      for (const where of [
        { at: { gte: at } },
        { is_on: true },
        { size: 2n },
        { bytes },
      ]) {
        deepStrictEqual(await matchIds("k_values", where), [2])
      }
    } finally {
      await context.db.schema.dropTable("k_values")
    }
  })
})

describe("utils/apply-where :: applyWhere :: edge", () => {
  test("given [a column with the name of an Object method] should [filter by the column]", () => {
    const { sql, bindings } = applyWhere(
      context,
      context.db("todos"),
      "todos",
      { constructor: "Bob" },
      { ...CALL, name: "todos" }
    ).toSQL()

    ok(sql.includes("constructor"))
    deepStrictEqual(bindings, ["Bob"])
  })
})

describe("utils/apply-where :: applyWhere :: invalid", () => {
  const applyToTodos = (where: object) =>
    applyWhere(context, context.db("todos"), "todos", where, {
      ...CALL,
      name: "todos",
    })
  const applyToComments = (input: unknown) =>
    applyWhere(
      context,
      context.db("comments"),
      "comments",
      { todo_id: input },
      { ...CALL, name: "todos.comments" }
    )

  test("given [a column set to undefined] should [throw a KValidationError naming the key, not match every row]", () => {
    throws(() => applyToComments(undefined), {
      name: "KValidationError",
      message:
        /^@asd14\/k\/findMany: 'todo_id' in the where of 'todos\.comments' is undefined/,
    })
  })

  test("given [an unknown operator] should [throw a KValidationError naming the operators that fit, and the one it got]", () => {
    throws(() => applyToComments({ like: "%a" }), {
      name: "KValidationError",
      message:
        /^@asd14\/k\/findMany: an operator of 'todo_id' in the where of 'todos\.comments' must be gt, gte, lt, lte or not, got 'like'$/,
    })
  })

  test("given [an object without an operator] should [throw a KValidationError naming the operators, not match every row]", () => {
    throws(() => applyToComments({}), {
      name: "KValidationError",
      message:
        "@asd14/k/findMany: 'todo_id' in the where of 'todos.comments' must have an operator: gt, gte, lt, lte or not, got {}",
    })
  })

  test("given [an object inside not or an array] should [throw a KValidationError naming the shape it got]", () => {
    for (const [input, shape] of [
      [{ not: { gt: 1 } }, "{ gt: Number }"],
      [[{}], "{}"],
    ] as const) {
      throws(() => applyToComments(input), {
        name: "KValidationError",
        message: new RegExp(
          `^@asd14/k/findMany: 'todo_id' in the where of 'todos\\.comments' must be .*, got ${shape.replaceAll(/[{}]/g, String.raw`\$&`)}$`
        ),
      })
    }
  })

  test("given [a function] should [throw a KValidationError naming its type]", () => {
    throws(() => applyToComments(() => 1), {
      name: "KValidationError",
      message: /got Function$/,
    })
  })

  test("given [a many relation filter other than one some or none] should [throw a KValidationError naming the relation and the quantifiers that fit]", () => {
    for (const comments of [
      null,
      { author_id: 3 },
      { some: {}, none: {} },
      { some: 1 },
    ]) {
      throws(() => applyToTodos({ comments }), {
        name: "KValidationError",
        message:
          /^@asd14\/k\/findMany: 'comments' in the where of 'todos' must be \{ some: where \} or \{ none: where \}, got /,
      })
    }
  })

  test("given [a one relation filter other than an object or null] should [throw a KValidationError naming the relation]", () => {
    throws(() => applyToTodos({ owner: 1 }), {
      name: "KValidationError",
      message:
        "@asd14/k/findMany: 'owner' in the where of 'todos' must be an object or null, got Number",
    })
  })

  test("given [an undefined key inside some and a one relation] should [throw a KValidationError naming the path of keys the caller wrote]", () => {
    throws(
      () =>
        applyToTodos({ comments: { some: { author: { name: undefined } } } }),
      {
        name: "KValidationError",
        message:
          /^@asd14\/k\/findMany: 'comments\.some\.author\.name' in the where of 'todos' is undefined/,
      }
    )
  })

  test("given [an undefined key inside none] should [throw a KValidationError naming the none in the path]", () => {
    throws(
      () => applyToTodos({ comments: { none: { author_id: undefined } } }),
      {
        name: "KValidationError",
        message:
          /^@asd14\/k\/findMany: 'comments\.none\.author_id' in the where/,
      }
    )
  })
})
