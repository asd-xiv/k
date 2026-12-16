# Why k

The terms, eg. Table, Relation and Include, are defined in
[vocabulary.md](vocabulary.md).

## Problem

**The pain**:

A route of an API reads rows with their related rows, eg. "the 10 newest todos
Linus commented on, each with its 3 newest comments and their authors". In knex,
that read takes 3 steps I write by hand in each route:

```ts
// 1. The todos
const todos = await db("todos")
  .select("todos.id", "todos.title")
  .whereExists(
    db("comments")
      .join("users", "users.id", "comments.author_id")
      .select(db.raw("1"))
      .whereRaw("?? = ??", ["comments.todo_id", "todos.id"])
      .where("users.name", "Linus")
  )
  .orderBy("todos.created_at", "desc")
  .limit(10)

// 2. 3 comments per todo, with their authors, in one query
const ranked = db("comments")
  .join("users", "users.id", "comments.author_id")
  .select(
    "comments.body",
    "comments.todo_id",
    "users.name",
    db.raw("row_number() over (partition by ?? order by ?? desc) as rank", [
      "comments.todo_id",
      "comments.created_at",
    ])
  )
  .whereIn("comments.todo_id", todos.map(({ id }) => id))
const comments = await db
  .from(ranked.as("ranked"))
  .where("rank", "<=", 3)
  .orderBy("rank")

// 3. Each todo's comments, under it
const byTodo = Map.groupBy(comments, comment => comment.todo_id)
```

Each step fails me:

1. knex types `select("todos.id")`, a `db.raw` and a joined column as `any`
   - I declare the result type of each route by hand, and the compiler cannot
     check it against the query
2. `LIMIT 3` caps the whole read at 3 comments, not 3 per todo
   - A limit per todo ranks the comments of each todo with `row_number()`, then
     keeps the rows ranked 3 or less. SQL runs `WHERE` before a window function,
     so the rank needs a subquery
   - The outer query sorts the rows again, by rank, because SQL does not keep
     the order of a subquery
3. I group the rows and remove the Link columns by hand, in every route

**The relief**:

I want to write the read as one declarative call over the knex I already use,
and get a result typed by the columns I name:

<!-- sh41: the same read as the first example of SPEC.md. Update both together -->

```ts
// 10 newest todos Linus commented on, each with its 3 newest comments and
// their authors
await k.findMany("todos", {
  fields: ["id", "title"],
  where: { comments: { some: { author: { name: "Linus" } } } },
  orderBy: { created_at: "desc" },
  limit: 10,
  include: {
    comments: {
      fields: ["body"],
      orderBy: { created_at: "desc" },
      limit: 3,
      include: { author: { fields: ["name"] } },
    },
  },
})
// => {
//   id: number
//   title: string
//   comments: {
//     body: string
//     author: { name: string } | null
//   }[]
// }[]
```

## Why not another tool

| Tool                             | Why not                                                                                                        |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------- |
| Prisma, Drizzle's relational API | a schema of their own in place of knex. They nest Relations as JSON, so a nested `Date` comes back as a string |
| Kysely                           | a query builder in place of knex, without Relations                                                            |
| Objection                        | models are classes, and a related list has no limit per parent                                                 |
| MikroORM                         | entities are classes with decorators, behind a unit of work                                                    |
