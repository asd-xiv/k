import { describe, expect, test } from "tstyche"

import type {
  ColumnName,
  Fields,
  Model,
  PickFromTable,
  PrimaryKeyOf,
  Where,
} from "./types.ts"
import type { Todo } from "#example/src/todos/todos.model.ts"

describe("types :: Model :: invalid", () => {
  test("given [the name of another table] should [fail on the table]", () => {
    expect({
      // @ts-expect-error Type '"users"' is not assignable to type '"todos"'
      table: "users",
    } satisfies Model<"todos">).type.not.toBeAssignableTo<Model<"todos">>()
  })

  test("given [a relation on a column the table lacks] should [fail on the column]", () => {
    expect({
      table: "todos",
      // @ts-expect-error Type '"ownr_id"' is not assignable to type 'ColumnName<"todos">'. Did you mean '"owner_id"'?
      relations: { owner: { one: "users", on: ["ownr_id", "id"] } },
    } satisfies Model<"todos">).type.not.toBeAssignableTo<Model<"todos">>()
  })

  test("given [a relation to a table Tables lacks] should [fail on the table]", () => {
    expect({
      table: "todos",
      // @ts-expect-error Type '"people"' is not assignable to type
      relations: { owner: { one: "people", on: ["owner_id", "id"] } },
    } satisfies Model<"todos">).type.not.toBeAssignableTo<Model<"todos">>()
  })

  test("given [a junction on a column the junction table lacks] should [fail on the column]", () => {
    expect({
      table: "comments",
      relations: {
        tags: {
          many: "tags",
          // @ts-expect-error Type '"tag_id"' is not assignable to type
          via: { table: "comment_tags", on: ["comment_id", "tag_id"] },
          on: ["id", "slug"],
        },
      },
    } satisfies Model<"comments">).type.not.toBeAssignableTo<
      Model<"comments">
    >()
  })

  test("given [a relation named after a column of its table] should [fail on the name]", () => {
    expect({
      table: "todos",
      // @ts-expect-error is not assignable to type 'undefined'
      relations: { title: { one: "users", on: ["owner_id", "id"] } },
    } satisfies Model<"todos">).type.not.toBeAssignableTo<Model<"todos">>()
  })

  test("given [a primary key the table lacks] should [fail on it]", () => {
    expect({
      table: "tags",
      // @ts-expect-error Type '"id"' is not assignable to type 'ColumnName<"tags"> | undefined'
      primaryKey: "id",
    } satisfies Model<"tags">).type.not.toBeAssignableTo<Model<"tags">>()
  })

  test("given [a transform of a column the table lacks] should [fail on the column]", () => {
    expect({
      table: "todos",
      // @ts-expect-error Type '() => { metta:
      transforms: () => ({ metta: { write: JSON.stringify } }),
    } satisfies Model<"todos">).type.not.toBeAssignableTo<Model<"todos">>()
  })

  test("given [a read transform that returns another type] should [fail on it]", () => {
    expect({
      table: "todos",
      // @ts-expect-error Type '() => { meta: { read: (value: string) => number; }; }' is not assignable
      transforms: () => ({ meta: { read: (value: string) => value.length } }),
    } satisfies Model<"todos">).type.not.toBeAssignableTo<Model<"todos">>()
  })
})

// A function that infers `F` from `fields`, as each read and write does
declare const toFields: <const F extends ColumnName<"todos">>(
  fields: Fields<"todos", F, "id">
) => F

// The same, for a table without an `id`, and without a model
declare const toTagFields: <const F extends ColumnName<"tags">>(
  fields: Fields<"tags", F, PrimaryKeyOf<[], "tags">>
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
  test("given [no primary key, or an empty array] should [fail, and name the key]", () => {
    // @ts-expect-error is not assignable to type '"fields must name the primary key 'id'"'
    toFields(["title"])
    // @ts-expect-error is not assignable to type '"fields must name the primary key 'id'"'
    toFields([])
  })

  test("given [a table without an id, or a model that names its key] should [fail, and ask for the model]", () => {
    // @ts-expect-error is not assignable to type '"the model of 'tags' must name its primaryKey"'
    toTagFields(["slug"])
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

describe("types :: Where :: valid", () => {
  test("given [one operator, or several] should [accept them]", () => {
    expect<Where<[], "todos">>().type.toBeAssignableFrom({ id: { gt: 1 } })
    expect<Where<[], "todos">>().type.toBeAssignableFrom({
      id: { gte: 1, lt: 5 },
    })
  })
})

describe("types :: Where :: invalid", () => {
  test("given [an object without an operator] should [fail, since it would match every row]", () => {
    expect<Where<[], "todos">>().type.not.toBeAssignableFrom({ id: {} })
  })

  test("given [an only operator that can be undefined] should [fail]", () => {
    expect<Where<[], "todos">>().type.not.toBeAssignableFrom<{
      id: { gt: number | undefined }
    }>()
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
      meta: Todo["meta"]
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
