import { describe, expect, test } from "tstyche"

import type { ColumnName, Fields, Models, PickFromTable } from "./types.ts"
import type { TodoMeta } from "#self/_test-utils/tables.ts"

describe("types :: Models :: invalid", () => {
  test("given [a relation on a column the table lacks] should [fail on the column]", () => {
    expect({
      todos: {
        // @ts-expect-error Type '"ownr_id"' is not assignable to type 'ColumnName<"todos">'. Did you mean '"owner_id"'?
        relations: { owner: { one: "users", on: ["ownr_id", "id"] } },
      },
    } satisfies Models).type.not.toBeAssignableTo<Models>()
  })

  test("given [a relation to a table Tables lacks] should [fail on the table]", () => {
    expect({
      todos: {
        // @ts-expect-error Type '"people"' is not assignable to type
        relations: { owner: { one: "people", on: ["owner_id", "id"] } },
      },
    } satisfies Models).type.not.toBeAssignableTo<Models>()
  })

  test("given [a junction on a column the junction table lacks] should [fail on the column]", () => {
    expect({
      comments: {
        relations: {
          tags: {
            many: "tags",
            // @ts-expect-error Type '"tag_id"' is not assignable to type
            via: { table: "comment_tags", on: ["comment_id", "tag_id"] },
            on: ["id", "slug"],
          },
        },
      },
    } satisfies Models).type.not.toBeAssignableTo<Models>()
  })

  test("given [a relation named after a column of its table] should [fail on the name]", () => {
    expect({
      todos: {
        // @ts-expect-error is not assignable to type 'undefined'
        relations: { title: { one: "users", on: ["owner_id", "id"] } },
      },
    } satisfies Models).type.not.toBeAssignableTo<Models>()
  })

  test("given [a primary key the table lacks] should [fail on it]", () => {
    expect({
      // @ts-expect-error Type '"id"' is not assignable to type 'ColumnName<"tags"> | undefined'
      tags: { primaryKey: "id" },
    } satisfies Models).type.not.toBeAssignableTo<Models>()
  })

  test("given [a transform of a column the table lacks] should [fail on the column]", () => {
    expect({
      todos: {
        // @ts-expect-error Type '() => { metta:
        transforms: () => ({ metta: { write: JSON.stringify } }),
      },
    } satisfies Models).type.not.toBeAssignableTo<Models>()
  })

  test("given [a read transform that returns another type] should [fail on it]", () => {
    expect({
      todos: {
        // @ts-expect-error Type '() => { meta: { read: (value: string) => number; }; }' is not assignable
        transforms: () => ({ meta: { read: (value: string) => value.length } }),
      },
    } satisfies Models).type.not.toBeAssignableTo<Models>()
  })
})

// A function that infers `F` from `fields`, as each read and write does
declare const toFields: <const F extends ColumnName<"todos">>(
  fields: Fields<"todos", F>
) => F

describe("types :: Fields :: valid", () => {
  test("given [columns of the table] should [infer their union]", () => {
    expect(toFields(["id", "title"])).type.toBe<"id" | "title">()
  })

  test("given [an array typed as every column] should [infer every column]", () => {
    const columns: ColumnName<"todos">[] = ["id"]

    expect(toFields(columns)).type.toBe<ColumnName<"todos">>()
  })
})

describe("types :: Fields :: invalid", () => {
  test("given [an empty array] should [fail]", () => {
    // @ts-expect-error Property '0' is missing in type '[]'
    toFields([])
  })

  test("given [a typo after the first column] should [fail on the typo]", () => {
    toFields([
      "id",
      // @ts-expect-error Type '"titel"' is not assignable to type 'ColumnName<"todos">'. Did you mean '"title"'?
      "titel",
    ])
  })

  test("given [an array of strings] should [fail, since k cannot type the result]", () => {
    const names: string[] = ["id"]

    // @ts-expect-error Argument of type 'string[]' is not assignable
    toFields(names)
  })
})

describe("types :: PickFromTable :: valid", () => {
  test("given [columns of the table] should [be an object of those columns]", () => {
    expect<PickFromTable<"todos", "id" | "title">>().type.toBe<{
      id: number
      title: string
    }>()
  })

  test("given [a nullable column] should [keep null in its type]", () => {
    expect<PickFromTable<"todos", "meta">>().type.toBe<{
      meta: TodoMeta | null
    }>()
  })
})

describe("types :: PickFromTable :: invalid", () => {
  test("given [a column the table lacks] should [fail on it]", () => {
    expect<PickFromTable<"todos", "id">>().type.not.toBeInstantiableWith<
      ["todos", "titel"]
    >()
  })
})
