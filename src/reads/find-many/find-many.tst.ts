import { describe, expect, test } from "tstyche"

import type { Todo } from "#example/src/todos/todos.model.ts"
import type { TestModels } from "#self/_test-utils/models.ts"
import type { KInstance } from "#self/build-k.ts"

declare const k: KInstance<TestModels>

describe("reads/find-many/find-many :: findMany :: valid", () => {
  test("given [nested includes] should [type each level by its fields and relation]", async () => {
    expect(
      await k.findMany("todos", {
        fields: ["id", "title", "meta"],
        where: { owner_id: 1, status: "open" },
        orderBy: { created_at: "desc" },
        limit: 10,
        include: {
          comments: {
            fields: ["id", "body"],
            where: { status: "approved" },
            orderBy: { created_at: "desc" },
            limit: 10,
            include: {
              author: { fields: ["id", "name"] },
              tags: { fields: ["slug", "name"], limit: Infinity },
            },
          },
          owner: { fields: ["id", "email"] },
        },
      })
    ).type.toBe<
      {
        id: number
        title: string
        meta: Todo["meta"]
        comments: {
          id: number
          body: string
          author: { id: number; name: string } | null
          tags: { slug: string; name: string }[]
        }[]
        owner: { id: number; email: string } | null
      }[]
    >()
  })

  test("given [a where on a relation's columns] should [type each by the related column]", async () => {
    expect(
      await k.findMany("todos", {
        fields: ["id"],
        where: {
          comments: { some: { status: "approved", author_id: [1, 2] } },
          owner: { name: { not: "Linus" } },
        },
        limit: 5,
      })
    ).type.toBe<{ id: number }[]>()
  })

  test("given [a table without a model] should [type its rows from Tables]", async () => {
    expect(
      await k.findMany("comment_tags", {
        fields: ["id", "tag_slug"],
        limit: Infinity,
      })
    ).type.toBe<{ id: number; tag_slug: string }[]>()
  })
})

describe("reads/find-many/find-many :: findMany :: invalid", () => {
  test("given [a typo in fields] should [fail on the typo]", () => {
    void k.findMany("todos", {
      // @ts-expect-error Type '"titel"' is not assignable to type 'ColumnName<"todos">'. Did you mean '"title"'?
      fields: ["titel"],
      limit: 1,
    })
  })

  test("given [a typo after the first field] should [fail on the typo]", () => {
    void k.findMany("todos", {
      fields: [
        "id",
        // @ts-expect-error Type '"titel"' is not assignable to type 'ColumnName<"todos">'. Did you mean '"title"'?
        "titel",
      ],
      limit: 1,
    })
  })

  test("given [a typo after the first field of an include] should [fail on the typo]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      include: {
        comments: {
          fields: [
            "id",
            // @ts-expect-error Type '"bdy"' is not assignable to type 'ColumnName<"comments">'. Did you mean '"body"'?
            "bdy",
          ],
          limit: 1,
        },
      },
    })
  })

  test("given [a typo in a where key] should [fail on the typo]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      // @ts-expect-error Object literal may only specify known properties, but 'stauts' does not exist
      where: { stauts: "open" },
    })
  })

  test("given [a typo next to a known key, in a where or an orderBy] should [fail on the typo]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      // @ts-expect-error 'stauts' does not exist in type 'Where<
      where: { status: "open", stauts: "open" },
    })
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      // @ts-expect-error 'craeted_at' does not exist in type 'OrderBy<"todos">'. Did you mean to write 'created_at'?
      orderBy: { id: "asc", craeted_at: "desc" },
    })
  })

  test("given [a typo in a relation filter] should [fail on the typo]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      // @ts-expect-error 'athor_id' does not exist in type 'Where<
      where: { comments: { some: { author: { name: "Ada" }, athor_id: 1 } } },
    })
  })

  test("given [a many relation filter without some or none] should [fail on it]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      // @ts-expect-error 'author_id' does not exist in type 'ManyWhere<
      where: { comments: { author_id: 1 } },
    })
  })

  test("given [a typo inside some, in an include's where] should [fail on the typo]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      include: {
        comments: {
          fields: ["id"],
          limit: 1,
          // @ts-expect-error Did you mean to write 'author_id'?
          where: { replies: { some: { athor_id: 1 } } },
        },
      },
    })
  })

  test("given [a where value of the wrong type] should [fail on the value]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      // @ts-expect-error Type '"closed"' is not assignable to type 'WhereValue<"open" | "done"> | undefined'
      where: { status: "closed" },
    })
  })

  test("given [a typo 3 levels deep] should [fail on the typo]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      include: {
        comments: {
          fields: ["id"],
          limit: 1,
          include: {
            // @ts-expect-error Type '"nme"' is not assignable to type 'ColumnName<"users">'. Did you mean '"name"'?
            author: { fields: ["nme"] },
          },
        },
      },
    })
  })

  test("given [a typo next to a known key, in an include's where or orderBy] should [fail on the typo]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      include: {
        comments: {
          fields: ["id"],
          limit: 1,
          // @ts-expect-error Type 'number' is not assignable to type 'never'
          where: { status: "approved", athor_id: 1 },
          // @ts-expect-error Type 'string' is not assignable to type 'never'
          orderBy: { id: "asc", craeted: "desc" },
        },
      },
    })
  })

  test("given [a relation the model lacks] should [fail on its name]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      include: {
        // @ts-expect-error Object literal may only specify known properties, but 'commnets' does not exist in type 'Include<
        commnets: { fields: ["id"], limit: 1 },
      },
    })
  })

  test("given [a many include without limit] should [fail on the include]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      include: {
        // @ts-expect-error Type '{ fields: "id"[]; }' is not assignable to type 'FindManyOptions<
        comments: { fields: ["id"] },
      },
    })
  })

  test("given [a one include with limit] should [fail on the include]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      include: {
        // @ts-expect-error Type 'number' is not assignable to type 'never'
        owner: { fields: ["id"], limit: 1 },
      },
    })
  })

  test("given [no limit] should [fail]", () => {
    // @ts-expect-error Argument of type '{ fields: "id"[]; }' is not assignable to parameter of type 'FindManyOptions<
    void k.findMany("todos", { fields: ["id"] })
  })

  test("given [a typo in an option] should [fail on the typo]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      // @ts-expect-error 'wher' does not exist in type 'FindManyOptions<
      wher: { id: 1 },
    })
  })

  test("given [fields without the primary key] should [fail, and name the key]", () => {
    // @ts-expect-error is not assignable to type '"fields must name the primary key 'id'"'
    void k.findMany("todos", { fields: ["title"], limit: 1 })
  })

  test("given [fields without the primary key in an include] should [fail on the include, and name the key]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      // @ts-expect-error is not assignable to type '"fields must name the primary key 'id'"'
      include: { comments: { fields: ["body"], limit: 1 } },
    })
  })

  test("given [a label in an include] should [fail on the label, since only a call takes one]", () => {
    void k.findMany("todos", {
      fields: ["id"],
      limit: 1,
      include: {
        // @ts-expect-error Type 'string' is not assignable to type 'never'
        comments: { label: "feed", fields: ["id"], limit: 1 },
      },
    })
  })
})
