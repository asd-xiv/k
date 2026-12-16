import { deepStrictEqual, throws } from "node:assert"
import { after, before, describe, test } from "node:test"

import { applyColumnWhere, applyWhere } from "./apply-where.ts"
import { queryRows } from "./query-rows.ts"
import { buildTestContext } from "#self/_test-utils/setup.ts"
import type { Context } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"

let context: Context

before(async () => {
  context = await buildTestContext()
})

after(() => context.db.destroy())

const matchIds = async (table: string, where: object) => {
  const query = context.db(table).select(`${table}.id`).orderBy(`${table}.id`)
  const rows = await queryRows(applyWhere(context, query, table, where))

  return rows.map(row => row["id"])
}

const findColumnIds = async (column: string, input: unknown) => {
  const query = context.db("comments").select("id").orderBy("id")
  const rows = await queryRows(applyColumnWhere(query, column, input))

  return rows.map(row => row["id"])
}

describe("utils/apply-where :: applyColumnWhere :: valid", () => {
  test("given [a value] should [match by =]", async () => {
    deepStrictEqual(await findColumnIds("todo_id", 4), [5, 6, 7])
  })

  test("given [an array] should [match by IN]", async () => {
    deepStrictEqual(await findColumnIds("todo_id", [1, 3]), [1, 2, 3, 4])
  })

  test("given [null] should [match IS NULL]", async () => {
    deepStrictEqual(await findColumnIds("parent_id", null), [1, 3, 4, 5])
  })

  test("given [operators] should [match all of them]", async () => {
    deepStrictEqual(await findColumnIds("id", { gt: 2, lte: 4 }), [3, 4])
    deepStrictEqual(await findColumnIds("id", { gte: 6 }), [6, 7])
    deepStrictEqual(await findColumnIds("id", { lt: 2 }), [1])
  })

  test("given [not] should [match by <>, NOT IN on an array, IS NOT NULL on null]", async () => {
    deepStrictEqual(await findColumnIds("todo_id", { not: 1 }), [4, 5, 6, 7])
    deepStrictEqual(await findColumnIds("todo_id", { not: [1, 4] }), [4])
    deepStrictEqual(await findColumnIds("parent_id", { not: null }), [2, 6, 7])
  })
})

describe("utils/apply-where :: applyColumnWhere :: invalid", () => {
  test("given [undefined] should [throw a KValidationError, not match every row]", () => {
    throws(
      () => applyColumnWhere(context.db("comments"), "todo_id", undefined),
      KValidationError
    )
  })

  test("given [an unknown operator] should [throw a KValidationError]", () => {
    throws(
      () => applyColumnWhere(context.db("comments"), "id", { like: "%a" }),
      KValidationError
    )
  })

  test("given [an object inside not or an array] should [throw a KValidationError]", () => {
    throws(
      () => applyColumnWhere(context.db("comments"), "id", { not: { gt: 1 } }),
      KValidationError
    )
    throws(
      () => applyColumnWhere(context.db("comments"), "id", [{}]),
      KValidationError
    )
  })

  test("given [a function] should [throw a KValidationError]", () => {
    throws(
      () => applyColumnWhere(context.db("comments"), "id", () => 1),
      KValidationError
    )
  })
})

describe("utils/apply-where :: applyWhere :: valid", () => {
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
})

describe("utils/apply-where :: applyWhere :: invalid", () => {
  test("given [a many relation filter other than one some or none] should [throw a KValidationError naming what it got]", () => {
    for (const [comments, shape] of [
      [null, "Null"],
      [{ author_id: 3 }, "{ author_id: Number }"],
      [{ some: {}, none: {} }, "{ some: Object, none: Object }"],
      [{ some: 1 }, "{ some: Number }"],
    ] as const) {
      throws(
        () => applyWhere(context, context.db("todos"), "todos", { comments }),
        (error: unknown) =>
          error instanceof KValidationError &&
          error.message.endsWith(`{ none: where }, got ${shape}`)
      )
    }
  })

  test("given [a one relation filter other than an object or null] should [throw a KValidationError]", () => {
    throws(
      () => applyWhere(context, context.db("todos"), "todos", { owner: 1 }),
      KValidationError
    )
  })
})
