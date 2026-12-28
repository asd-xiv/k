# Why k

## Table of contents

<!-- vim-markdown-toc GFM -->

- [The read by hand (pain)](#the-read-by-hand-pain)
- [The read with k (relief)](#the-read-with-k-relief)
  - [How `k` does it](#how-k-does-it)
- [Why not write these calls by hand](#why-not-write-these-calls-by-hand)
- [Why not another tool](#why-not-another-tool)

<!-- vim-markdown-toc -->

## The read by hand (pain)

An app often starts from a tutorial: one table, and a route that lists its rows.
A few lines of SQL are enough, without a library:

```sql
select id, title
from todos
order by created_at desc
limit 10
```

Then real users come, with real use cases. They comment on a todo, reply to a
comment, tag it as a bug. Each use case adds a table, a Relation, or both:

```mermaid
erDiagram
  todos }o--|| users : owner
  todos ||--o{ comments : comments
  comments }o--|| users : author
  comments ||--o{ comments : replies
  comments }o--o{ tags : tags
```

The tutorial's examples stop helping here. Each route now reads a slice of
several tables: it filters by a Relation, nests related rows, or both. A query
library has to make these reads short and typed:

| Route                   | Reads                                                                                     |
| :---------------------- | :---------------------------------------------------------------------------------------- |
| `GET /feed`             | the 10 newest todos Linus commented on, each with its 3 newest comments and their authors |
| `GET /todos/:id`        | a todo with its owner, and its 20 newest comments, each with its author and its replies   |
| `GET /me/unanswered`    | my open todos with a comment that has no reply                                            |
| `GET /comments?tag=bug` | the 20 newest comments tagged `bug`, each with its author and the comment it replies to   |

For each read, I write plumbing in the route, in place of domain code:

- an `exists` for each filter on a Relation
- a ranked subquery for each list of related rows with a `limit`
- a loop that puts the related rows under their parents

`GET /feed`, in knex, takes 3 steps I write by hand. Under each query is the SQL
it runs on Postgres:

```ts
// 1. The todos
const todos = await db("todos")
  .select("id", "title")
  .whereExists(
    db("comments")
      .join("users", "users.id", "comments.author_id")
      .where("comments.todo_id", db.ref("todos.id"))
      .where("users.name", "Linus")
  )
  .orderBy("created_at", "desc")
  .limit(10)
```

```sql
select "id", "title"
from "todos"
where exists (
  select *
  from "comments"
  inner join "users" on "users"."id" = "comments"."author_id"
  where "comments"."todo_id" = "todos"."id" and "users"."name" = 'Linus'
)
order by "created_at" desc
limit 10
```

```ts
// 2. 3 comments per todo, with their authors, in one query
const ranked = db("comments")
  .join("users", "users.id", "comments.author_id")
  .select("comments.body", "comments.todo_id", "users.name")
  .rowNumber("rank", { column: "created_at", order: "desc" }, "todo_id")
  .whereIn("comments.todo_id", todos.map(({ id }) => id))
const comments = await db
  .from(ranked.as("ranked"))
  .where("rank", "<=", 3)
  .orderBy("rank")
```

```sql
select *
from (
  select
    "comments"."body",
    "comments"."todo_id",
    "users"."name",
    row_number() over (
      partition by "todo_id"
      order by "created_at" desc
    ) as "rank"
  from "comments"
  inner join "users" on "users"."id" = "comments"."author_id"
  where "comments"."todo_id" in (4, 1)
) as "ranked"
where "rank" <= 3
order by "rank" asc
```

knex types the todos, but the join turns each comment into `any`. I now have to
declare the result type of the route by hand, and the compiler cannot check it.

`LIMIT 3` would cap the whole read at 3 comments, not 3 per todo. So
`row_number() over (…)`, a window function, numbers the comments of each todo,
newest first. Postgres computes that number after `WHERE`, so the same query
cannot filter on it:

```sql
select
  body,
  row_number() over (partition by todo_id order by created_at desc) as rank
from comments
where rank <= 3
-- ERROR: column "rank" does not exist
```

So the numbered query goes inside `from (…)`, and the outer query filters by the
number. It also sorts by it, because the `order by` inside `over (…)` only
numbers the rows.

```ts
// 3. Each todo's comments, under it
const byTodo = Map.groupBy(comments, comment => comment.todo_id)
```

Then I remove `todo_id` and `rank` from each comment, in every route.

## The read with k (relief)

I want to write the read as one declarative call over the knex I already use,
and get a nested result, fully typed by the columns I name:

<!-- sh41: the same read as the first example of SPEC.md. Update both together -->

```ts
// 10 newest todos Linus commented on, each with its 3 newest comments and
// their authors
await k.findMany("todos", {
  fields: ["id", "title"],
  where: {
    comments: {
      some: { author: { name: "Linus" } }
    }
  },
  orderBy: { created_at: "desc" },
  limit: 10,
  include: {
    comments: {
      fields: ["id", "body"],
      orderBy: { created_at: "desc" },
      limit: 3,
      include: {
        author: { fields: ["id", "name"] }
      },
    },
  },
})
// => {
//   id: number
//   title: string
//   comments: {
//     id: number
//     body: string
//     author: { id: number; name: string } | null
//   }[]
// }[]
```

### How `k` does it

k turns the call into one knex query for the todos, and one per Include. Under
each is the SQL it runs on Postgres. The first shows as a diff against the SQL
of the read by hand:

```ts
// 1. The todos
const todos = await db("todos")
  .select("todos.id", "todos.title")
  .whereExists(
    db("comments as k_1_comments")
      .select(db.raw("1"))
      .whereRaw("?? = ??", ["k_1_comments.todo_id", "todos.id"])
      .whereExists(
        db("users as k_2_author")
          .select(db.raw("1"))
          .whereRaw("?? = ??", ["k_2_author.id", "k_1_comments.author_id"])
          .where("k_2_author.name", "Linus")
      )
  )
  .orderBy("todos.created_at", "desc")
  .limit(10)
```

```diff
-select "id", "title"
+select "todos"."id", "todos"."title"
 from "todos"
 where exists (
-  select *
-  from "comments"
-  inner join "users" on "users"."id" = "comments"."author_id"
-  where "comments"."todo_id" = "todos"."id" and "users"."name" = 'Linus'
+  select 1
+  from "comments" as "k_1_comments"
+  where "k_1_comments"."todo_id" = "todos"."id"
+    and exists (
+      select 1
+      from "users" as "k_2_author"
+      where "k_2_author"."id" = "k_1_comments"."author_id"
+        and "k_2_author"."name" = 'Linus'
+    )
 )
-order by "created_at" desc
+order by "todos"."created_at" desc
 limit 10
```

k writes an `exists` per Relation, not a join, so it builds the filter one level
at a time, for any mix of `some` and `none`. A join would need another shape for
each mix, eg. a `left join … is null` for each `none`.

This finds the todos with a comment that has no reply:

```ts
where: { comments: { some: { replies: { none: {} } } } }
```

```sql
where exists (
  select 1
  from "comments" as "k_1_comments"
  where "k_1_comments"."todo_id" = "todos"."id"
    and not exists (
      select 1
      from "comments" as "k_2_replies"
      where "k_2_replies"."parent_id" = "k_1_comments"."id"
    )
)
```

The nesting costs nothing here: Postgres runs k's query 1 and the join of the
read by hand with the same plan, and on 1,000,000 comments both read 2,829 rows
in 2.5 ms.

```ts
// 2. The 3 newest comments of each todo. k adds `author_id`, which the `author`
// Include needs
const newest = db("comments")
  .select(
    "comments.id",
    "comments.body",
    "comments.author_id",
    "comments.todo_id as klink"
  )
  .select(
    db.raw("row_number() over (order by ?? desc) as ??", [
      "comments.created_at",
      "k_rank",
    ])
  )
  .where("comments.todo_id", db.ref("k_group.k_value"))
  .orderBy("comments.created_at", "desc")
  .limit(3)
const ids = todos.map(({ id }) => id)
const comments = await db
  .select("k_related.*")
  .from(
    db.raw(
      `(select distinct unnest(array[
          (select comments.todo_id from comments limit 0), ${ids.map(() => "?").join(", ")}
        ])) as k_group(k_value) cross join lateral ? as k_related`,
      [...ids, newest]
    )
  )
  .orderBy("k_rank")
```

```sql
select "k_related".*
from (
  select distinct unnest(array[
    (select "comments"."todo_id" from "comments" limit 0), 4, 1
  ])
) as "k_group"("k_value")
cross join lateral (
  select
    "comments"."id",
    "comments"."body",
    "comments"."author_id",
    "comments"."todo_id" as "klink",
    row_number() over (order by "comments"."created_at" desc) as "k_rank"
  from "comments"
  where "comments"."todo_id" = "k_group"."k_value"
  order by "comments"."created_at" desc
  limit 3
) as "k_related"
order by "k_rank" asc
```

With an index on `todo_id` and `created_at`, the lateral join stops after 3
comments per todo. The window function of the read by hand reads every comment
of the 10 todos. For an Include with a `where` or a junction table, k also sends
a window function, because it is usually faster there, see
[limit-per-parent.md](internals/limit-per-parent.md).

```ts
// 3. The author of each comment
const authors = await db("users")
  .select("users.id", "users.name", "users.id as klink")
  .whereIn("users.id", [...new Set(comments.map(({ author_id }) => author_id))])
```

```sql
select "users"."id", "users"."name", "users"."id" as "klink"
from "users"
where "users"."id" in (3, 1, 2)
```

k then nests the rows:

```text
for each comment of query 2
  put it under the todo whose id = comment.klink
  set comment.author to the user whose klink = comment.author_id, or null
remove klink, k_rank and author_id from every row
```

## Why not write these calls by hand

You can: they are plain knex, and `k.db`, your knex instance, runs them. But
they keep the 3 problems of the read by hand:

1. The comments and the nested result come back as `any`. k types the whole
   result from `fields` and `include`
2. Each read needs an `exists` per Relation in its `where`, with an alias per
   level, and a subquery per `many` Include with a `limit` or an `offset`. k
   writes them from the call
3. Each read nests the rows and removes the columns it added. k does it once,
   for every read

The read by hand costs less to run: it sends 2 queries where k sends 3. It takes
4.19 ms by hand and 4.55 ms with k, see
[Why not another tool](#why-not-another-tool).

## Why not another tool

I wrote the same 3 tasks with each tool, on Postgres 19, with 100,000 todos and
1,000,000 comments:

1. Find the 10 newest todos Linus commented on, each with its 3 newest comments
   and their authors
2. Create a todo and its 2 comments, in a transaction
3. Count the open todos without a comment

| Tool         | Replaces knex | Type mistakes caught, of 16 | Setup, tokens | Tasks, tokens | Find, ms | Install, MB |
| :----------- | :------------ | --------------------------: | ------------: | ------------: | -------: | ----------: |
| k            | no            |                          16 |           255 |           311 |     4.55 |         4.6 |
| knex by hand | -             |                           6 |           147 |           488 |     4.19 |         3.8 |
| Prisma       | yes           |                           9 |           264 |           282 |     4.99 |        78.0 |
| Drizzle      | yes           |                          14 |           388 |           446 |    14.52 |        11.0 |
| Kysely       | yes           |                          16 |           143 |           483 |     3.41 |         2.2 |
| Objection    | no, on knex   |                           3 |           306 |           222 |     5.24 |         6.1 |
| MikroORM     | yes           |                          16 |           279 |           284 |     6.58 |         5.2 |

- Type mistakes: 16 calls with one mistake each, eg. a misspelled column
- Tokens: the words and symbols of the code, eg. `findMany` or `(`. The setup
  declares the tables and their relations
- Find: the median time of task 1

Per tool:

- Prisma: its own schema file, and a client that `prisma generate` writes from
  it, in place of knex. The `prisma` package, which contains that command,
  installs 136 packages, 210 MB. The table leaves it out
- Drizzle: its find builds the comments of every matching todo before it
  keeps 10. Its relational API cannot filter by a Relation
- Kysely: it installs less and runs faster than knex and k. But each Include is
  a `jsonArrayFrom` written by hand, and a nested `Date` comes back as a string
- Objection: models are classes, and the limit per parent lives in a modifier on
  the model, apart from the read
- MikroORM: entities behind a unit of work, a fork per request and a `flush` per
  write. Its `none` filter becomes `not in`: the count takes 249 ms against k's
  107 ms
