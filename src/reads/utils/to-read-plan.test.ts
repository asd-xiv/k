import { deepStrictEqual, doesNotThrow, throws } from "node:assert"
import { after, before, describe, test } from "node:test"

import { toReadPlan } from "./to-read-plan.ts"
import { buildTestContext } from "#self/_test-utils/setup.ts"
import type { Context } from "#self/context.ts"
import { postgresql } from "#self/dialects/postgresql/postgresql.ts"
import { KValidationError } from "#self/k-error.ts"

let context: Context

before(async () => {
  context = await buildTestContext({ isSeeded: false })
})

after(() => context.db.destroy())

describe("reads/utils/to-read-plan :: toReadPlan :: valid", () => {
  test("given [a label and nested includes] should [put the call in each query, and the path of each include in its query]", () => {
    const plan = toReadPlan(
      context,
      "todos",
      {
        fields: ["id"],
        limit: 10,
        include: {
          comments: {
            fields: ["id"],
            limit: 3,
            include: { author: { fields: ["name"] } },
          },
        },
      },
      { fn: "findMany", label: "feed/list" }
    )
    const [comments] = plan.includes
    const [author] = comments?.includes ?? []

    deepStrictEqual(
      [
        plan.query.queryContext(),
        comments?.toQuery([1]).queryContext(),
        author?.toQuery([1]).queryContext(),
      ],
      [
        { k: { fn: "findMany", table: "todos", label: "feed/list" } },
        {
          k: {
            fn: "findMany",
            table: "todos",
            include: "comments",
            label: "feed/list",
          },
        },
        {
          k: {
            fn: "findMany",
            table: "todos",
            include: "comments.author",
            label: "feed/list",
          },
        },
      ]
    )
  })

  test("given [an include with a where or a junction] should [send Postgres a window function, else a lateral join]", () => {
    const fields = ["id"]
    const isLateral = (include: object) => {
      const plan = toReadPlan(
        { ...context, dialect: postgresql },
        "comments",
        { fields, limit: 10, include },
        { fn: "findMany" }
      )

      return plan.includes[0]?.toQuery([1]).toSQL().sql.includes("lateral")
    }

    deepStrictEqual(
      [
        isLateral({ replies: { fields, limit: 3 } }),
        isLateral({ replies: { fields, limit: 3, where: {} } }),
        isLateral({ replies: { fields, limit: 3, where: { id: 1 } } }),
        isLateral({ tags: { fields: ["slug"], limit: 3 } }),
      ],
      [true, true, false, false]
    )
  })
})

describe("reads/utils/to-read-plan :: toReadPlan :: edge", () => {
  test("given [a one include with a limit of 0] should [read every related row, since a one include has no page]", () => {
    const plan = toReadPlan(
      context,
      "todos",
      {
        fields: ["id"],
        limit: 10,
        include: { owner: { fields: ["id"], limit: 0 } },
      },
      { fn: "findMany" }
    )
    const { sql } = plan.includes[0]?.toQuery([1]).toSQL() ?? { sql: "" }

    deepStrictEqual(
      [sql.includes("k_rank"), sql.includes("limit")],
      [false, false]
    )
  })

  test("given [a one include with a limit that is not a count] should [ignore it, since a one include has no page]", () => {
    doesNotThrow(() => {
      toReadPlan(
        context,
        "todos",
        {
          fields: ["id"],
          limit: 10,
          include: { owner: { fields: ["id"], limit: -1 } },
        },
        { fn: "findMany" }
      )
    })
  })
})

// toReadPlan runs no query, so a throw from it comes before the read's first
// query, whatever rows the tables hold
describe("reads/utils/to-read-plan :: toReadPlan :: invalid", () => {
  test("given [an include with the name of an Object method] should [throw a KValidationError naming the relations]", () => {
    throws(
      () =>
        toReadPlan(
          context,
          "tags",
          { fields: ["slug"], limit: 1, include: { constructor: {} } },
          { fn: "findMany" }
        ),
      {
        name: "KValidationError",
        message:
          "@asd14/k/findMany: 'tags' has no relation 'constructor'. It has none",
      }
    )
  })

  test("given [a where, an orderBy or an include other than an object] should [throw a KValidationError naming the option, and the type it got]", () => {
    for (const key of ["where", "orderBy", "include"]) {
      for (const [input, shape] of [
        [null, "Null"],
        [() => ({}), "Function"],
      ] as const) {
        throws(
          () =>
            toReadPlan(
              context,
              "todos",
              { fields: ["id"], limit: 1, [key]: input },
              { fn: "findMany" }
            ),
          {
            name: "KValidationError",
            message: `@asd14/k/findMany: the ${key} of 'todos' must be an object, got ${shape}`,
          }
        )
      }
    }
  })

  test("given [include options other than an object] should [throw a KValidationError naming the options of the include, and what they are]", () => {
    throws(
      () =>
        toReadPlan(
          context,
          "todos",
          { fields: ["id"], limit: 10, include: { owner: true } },
          { fn: "findMany" }
        ),
      {
        name: "KValidationError",
        message:
          /the options of 'todos\.owner' must be an object, got Boolean$/,
      }
    )
  })

  test("given [empty fields] should [throw a KValidationError naming the fields of the table]", () => {
    throws(
      () =>
        toReadPlan(
          context,
          "todos",
          { fields: [], limit: 10 },
          { fn: "findMany" }
        ),
      {
        name: "KValidationError",
        message: /the fields of 'todos' must be/,
      }
    )
  })

  test("given [no limit] should [throw a KValidationError naming the limit of the table]", () => {
    throws(
      () =>
        toReadPlan(context, "todos", { fields: ["id"] }, { fn: "findMany" }),
      { name: "KValidationError", message: /the limit of 'todos' must be/ }
    )
  })

  test("given [a many include without a limit] should [throw a KValidationError naming the limit of the include]", () => {
    throws(
      () =>
        toReadPlan(
          context,
          "todos",
          {
            fields: ["id"],
            limit: 10,
            include: { comments: { fields: ["id"] } },
          },
          { fn: "findMany" }
        ),
      {
        name: "KValidationError",
        message: /the limit of 'todos\.comments' must be/,
      }
    )
  })

  test("given [an include with a where key set to undefined] should [throw a KValidationError]", () => {
    throws(
      () =>
        toReadPlan(
          context,
          "todos",
          {
            fields: ["id"],
            limit: 10,
            include: {
              comments: {
                fields: ["id"],
                where: { author_id: undefined },
                limit: 3,
              },
            },
          },
          { fn: "findMany" }
        ),
      KValidationError
    )
  })

  test("given [a nested include with a limit that is not a count] should [throw a KValidationError naming the limit of the nested include]", () => {
    throws(
      () =>
        toReadPlan(
          context,
          "todos",
          {
            fields: ["id"],
            limit: 10,
            include: {
              comments: {
                fields: ["id"],
                limit: 3,
                include: { replies: { fields: ["id"], limit: -1 } },
              },
            },
          },
          { fn: "findMany" }
        ),
      {
        name: "KValidationError",
        message: /the limit of 'comments\.replies'/,
      }
    )
  })

  test("given [an include without fields] should [throw a KValidationError naming the fields of the include]", () => {
    throws(
      () =>
        toReadPlan(
          context,
          "todos",
          { fields: ["id"], limit: 10, include: { owner: { limit: 1 } } },
          { fn: "findMany" }
        ),
      { name: "KValidationError", message: /the fields of 'todos\.owner'/ }
    )
  })
})
