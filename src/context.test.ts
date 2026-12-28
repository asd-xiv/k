import { deepStrictEqual, ok, strictEqual, throws } from "node:assert"
import { describe, test } from "node:test"

import { getModel, toRuntimeModels } from "./context.ts"
import { sqlite3 } from "./dialects/sqlite3/sqlite3.ts"
import { KValidationError } from "./k-error.ts"

const JSON_TRANSFORM = { write: JSON.stringify, read: JSON.parse }

describe("context :: toRuntimeModels :: valid", () => {
  test("given [relations] should [name each relation's table and columns]", () => {
    const models = toRuntimeModels({
      dialect: sqlite3,
      models: [
        {
          table: "todos",
          relations: {
            owner: { one: "users", on: ["owner_id", "id"] },
            comments: { many: "comments", on: ["id", "todo_id"] },
          },
        },
        {
          table: "comments",
          relations: {
            tags: {
              many: "tags",
              via: { table: "comment_tags", on: ["comment_id", "tag_slug"] },
              on: ["id", "slug"],
            },
          },
        },
      ],
    })

    deepStrictEqual(getModel({ models }, "todos").relations, {
      owner: {
        isMany: false,
        table: "users",
        sourceKey: "owner_id",
        targetKey: "id",
      },
      comments: {
        isMany: true,
        table: "comments",
        sourceKey: "id",
        targetKey: "todo_id",
      },
    })
    deepStrictEqual(getModel({ models }, "comments").relations, {
      tags: {
        isMany: true,
        table: "tags",
        sourceKey: "id",
        targetKey: "slug",
        junction: {
          table: "comment_tags",
          sourceKey: "comment_id",
          targetKey: "tag_slug",
        },
      },
    })
  })

  test("given [a model with or without a primaryKey] should [keep it, or default it to id]", () => {
    const models = toRuntimeModels({
      dialect: sqlite3,
      models: [{ table: "todos" }, { table: "tags", primaryKey: "slug" }],
    })

    strictEqual(getModel({ models }, "todos").primaryKey, "id")
    strictEqual(getModel({ models }, "tags").primaryKey, "slug")
  })

  test("given [transforms] should [call them once, with the name of the dialect]", () => {
    const dialects: string[] = []

    toRuntimeModels({
      dialect: sqlite3,
      models: [
        {
          table: "todos",
          transforms: (dialect: string) => {
            dialects.push(dialect)

            return { meta: JSON_TRANSFORM }
          },
        },
      ],
    })

    deepStrictEqual(dialects, ["sqlite3"])
  })

  test("given [transforms] should [run each on a value, and pass null and undefined as they are]", () => {
    const models = toRuntimeModels({
      dialect: sqlite3,
      models: [
        { table: "todos", transforms: () => ({ meta: JSON_TRANSFORM }) },
      ],
    })
    const {
      readers: { meta: read },
      writers: { meta: write },
    } = getModel({ models }, "todos")

    ok(read && write)
    deepStrictEqual(read('{"labels":[]}'), { labels: [] })
    strictEqual(write({ labels: [] }), '{"labels":[]}')
    strictEqual(read(null), null)
    strictEqual(read(undefined), undefined)
    strictEqual(write(null), null)
    strictEqual(write(undefined), undefined)
  })
})

describe("context :: toRuntimeModels :: invalid", () => {
  test("given [models that are not an array] should [throw a KValidationError with what it got]", () => {
    throws(() => toRuntimeModels({ dialect: sqlite3, models: { todos: {} } }), {
      name: "KValidationError",
      message:
        "@asd14/k/buildK: the models must be an array, got { todos: Object }",
    })
  })

  test("given [a model without the name of its table] should [throw a KValidationError naming its place in the list]", () => {
    for (const model of ["todos", {}, { table: 1 }, undefined]) {
      throws(
        () =>
          toRuntimeModels({
            dialect: sqlite3,
            models: [{ table: "todos" }, model],
          }),
        { name: "KValidationError", message: /models\[1\]/ }
      )
    }
  })

  test("given [two models of one table] should [throw a KValidationError naming the table]", () => {
    throws(
      () =>
        toRuntimeModels({
          dialect: sqlite3,
          models: [{ table: "tags", primaryKey: "slug" }, { table: "tags" }],
        }),
      { name: "KValidationError", message: /'tags'/ }
    )
  })

  test("given [a primaryKey that is not a string] should [throw a KValidationError]", () => {
    throws(
      () =>
        toRuntimeModels({
          dialect: sqlite3,
          models: [{ table: "todos", primaryKey: 1 }],
        }),
      KValidationError
    )
  })

  test("given [relations that are not an object] should [throw a KValidationError]", () => {
    throws(
      () =>
        toRuntimeModels({
          dialect: sqlite3,
          models: [{ table: "todos", relations: "owner" }],
        }),
      KValidationError
    )
  })

  test("given [a relation that is not one, many or many via] should [throw a KValidationError naming it]", () => {
    for (const relation of [
      { one: "users", on: ["owner_id"] },
      { one: "users", many: "users", on: ["owner_id", "id"] },
      { one: "users", via: { table: "x", on: ["a", "b"] }, on: ["a", "b"] },
      { many: "tags", via: "comment_tags", on: ["id", "slug"] },
      {
        many: "tags",
        via: { table: "comment_tags", on: ["a"] },
        on: ["a", "b"],
      },
      { many: "tags" },
      "users",
    ]) {
      throws(
        () =>
          toRuntimeModels({
            dialect: sqlite3,
            models: [{ table: "todos", relations: { x: relation } }],
          }),
        { name: "KValidationError", message: /'todos\.x'/ }
      )
    }
  })

  test("given [a relation named after a column its table links by] should [throw a KValidationError naming it]", () => {
    throws(
      () =>
        toRuntimeModels({
          dialect: sqlite3,
          models: [
            {
              table: "posts",
              relations: { author: { one: "users", on: ["author", "id"] } },
            },
          ],
        }),
      { name: "KValidationError", message: /'posts\.author'/ }
    )
  })

  test("given [transforms that are not a function] should [throw a KValidationError]", () => {
    throws(
      () =>
        toRuntimeModels({
          dialect: sqlite3,
          models: [{ table: "todos", transforms: {} }],
        }),
      KValidationError
    )
  })

  test("given [transforms that return undefined or an array] should [throw a KValidationError naming the table]", () => {
    for (const columns of [undefined, []]) {
      throws(
        () =>
          toRuntimeModels({
            dialect: sqlite3,
            models: [{ table: "todos", transforms: () => columns }],
          }),
        { name: "KValidationError", message: /transforms of 'todos' must be/ }
      )
    }
  })

  test("given [a transform without a read or a write function] should [throw a KValidationError naming the column]", () => {
    for (const transform of [JSON.parse, {}, { read: "JSON.parse" }]) {
      throws(
        () =>
          toRuntimeModels({
            dialect: sqlite3,
            models: [
              { table: "todos", transforms: () => ({ meta: transform }) },
            ],
          }),
        { name: "KValidationError", message: /'todos\.meta'/ }
      )
    }
  })
})

describe("context :: getModel :: edge", () => {
  test("given [a table without a model] should [return a model with the id primary key and nothing else]", () => {
    deepStrictEqual(
      getModel({ models: toRuntimeModels({ dialect: sqlite3 }) }, "users"),
      {
        primaryKey: "id",
        relations: {},
        readers: {},
        writers: {},
      }
    )
  })

  test("given [a table with the name of an Object method, without a model] should [return the default model]", () => {
    const models = toRuntimeModels({ dialect: sqlite3 })

    deepStrictEqual(
      getModel({ models }, "toString"),
      getModel({ models }, "users")
    )
  })
})
