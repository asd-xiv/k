import { describe, expect, test } from "tstyche"

import type { Models } from "./types.ts"
import "#self/_test-utils/tables.ts"

describe("types :: Models :: invalid", () => {
  test("given [a relation on a column the table lacks] should [fail on the column]", () => {
    expect({
      todos: {
        // @ts-expect-error Type '"ownr_id"' is not assignable to type 'Column<"todos">'. Did you mean '"owner_id"'?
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
      // @ts-expect-error Type '"id"' is not assignable to type 'Column<"tags"> | undefined'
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
