# Limit a `many` Include per parent

This call asks for the 3 newest comments of each todo:

```ts
await k.findMany("todos", {
  fields: ["id", "title"],
  where: { id: [1, 4] },
  limit: 10,
  include: {
    comments: {
      fields: ["id", "body"],
      orderBy: { created_at: "desc" },
      limit: 3,
    },
  },
})
```

k reads the comments of both todos in one query. A `limit 3` on that query
returns 3 comments in total, not 3 per todo. SQL has two ways to limit them per
todo:

```text
window function                       lateral join

read the comments of both todos       for each todo
number them per todo, newest first      read its comments, newest first
keep the numbers 1 to 3                 stop after 3
```

k picks one by the database and the Include:

```text
on Postgres, without a `where` or a junction table  -> lateral join
otherwise                                           -> window function
```

Both return the same rows, so the pick changes only the speed:

- When an index has the comments of each todo in order, the lateral join stops
  after 3 per todo. The window function reads every comment, to number them
- The lateral join runs once per todo. A `where` or a junction table adds work
  to each run, and the window function does that work once
- SQLite has no lateral join

## The lateral join

k sends this for the call above, on Postgres:

```sql
select "k_related".*
from (
  select distinct unnest(array[
    (select "comments"."todo_id" from "comments" limit 0), 1, 4
  ])
) as "k_group"("k_value")
cross join lateral (
  select
    "comments"."id",
    "comments"."body",
    "comments"."todo_id" as "klink",
    row_number() over (order by "comments"."created_at" desc) as "k_rank"
  from "comments"
  where "comments"."todo_id" = "k_group"."k_value"
  order by "comments"."created_at" desc
  limit 3
) as "k_related"
order by "k_rank" asc
```

- k sends `1` and `4` as parameters, and Postgres reads an array of parameters
  as text. `(select … limit 0)` returns no row, but gives the array the type of
  `todo_id`
- The ids come from an array, not from `todos`, so `k.include` also finds the
  comments of a todo the app just deleted

## The window function

k sends this for the same call, on SQLite:

```sql
select *
from (
  select
    "comments"."id",
    "comments"."body",
    "comments"."todo_id" as "klink",
    row_number() over (
      partition by "comments"."todo_id"
      order by "comments"."created_at" desc
    ) as "k_rank"
  from "comments"
  where "comments"."todo_id" in (1, 4)
) as "k_ranked"
where "k_rank" > 0 and "k_rank" <= 3
order by "k_rank" asc
```

The `0` in `"k_rank" > 0` is the `offset` of the Include.

## Kysely's subquery, for comparison

Kysely's `jsonArrayFrom` also reads the comments one todo at a time, then
returns them as JSON:

```sql
select "p"."id", (
  select coalesce(json_agg(agg), '[]')
  from (
    select "comments"."id", "comments"."body"
    from "comments"
    where "comments"."todo_id" = "p"."id"
    order by "comments"."created_at" desc
    limit 3
  ) as agg
) as "comments"
from "todos" as "p"
where "p"."id" in (1, 4)
```

## What each one costs

Postgres 19 takes this long to read the first 3 related rows of each parent row.
The most common reads come first. The bold time is the query k sends:

| The read                                           | Parent rows | Related rows they have | Related rows the `where` keeps | Window function |  Lateral join |    Kysely |
| :------------------------------------------------- | ----------: | ---------------------: | -----------------------------: | --------------: | ------------: | --------: |
| the comments of a page of todos                    |          10 |                    123 |                            123 |         0.27 ms |   **0.15 ms** |   0.15 ms |
| the same, only of one author                       |          10 |                    123 |                              1 |     **0.34 ms** |       1.56 ms |   1.59 ms |
| the tags of a page of comments, through a junction |          10 |                     30 |                             30 |     **0.34 ms** |       0.73 ms |   0.65 ms |
| the comments of many todos                         |       1,000 |                 12,328 |                         12,328 |        11.06 ms |   **4.64 ms** |   4.67 ms |
| the same, only of one author                       |       1,000 |                 12,328 |                             16 |     **0.76 ms** |     150.00 ms | 148.15 ms |
| the tags of many comments, through a junction      |       1,000 |                  3,000 |                          3,000 |     **2.98 ms** |      58.28 ms |  59.11 ms |
| a page of todos, one has 50,000 comments           |          10 |                 50,123 |                         50,123 |        28.19 ms |   **0.14 ms** |   0.13 ms |
| the same, without one blocked author               |          10 |                 50,123 |                         50,073 |    **28.80 ms** |       0.14 ms |   0.13 ms |
| a page of todos, without an index on `todo_id`     |          10 |                    123 |                            123 |        31.52 ms | **385.44 ms** | 337.57 ms |

k sends the slower one in the last two reads:

- A `where` that keeps nearly every row. k cannot know how many rows a `where`
  keeps before it runs, see
  [One parent has tens of thousands of rows](#one-parent-has-tens-of-thousands-of-rows)
- A missing index, a mistake in the app, see
  [The Link column has no index](#the-link-column-has-no-index)

> [!NOTE]\
> Each time is the median of 21 runs, after one run that warms the caches. The
> data is 1,000 users, 100,000 todos and 1,000,000 comments, with an index on
> `comments (todo_id, created_at)` and one on `comments (author_id)`. The
> junction table has 300,000 rows, with an index on `comment_id`.

## When an Include is slow

### The Link column has no index

Add one in a knex migration, with the Link column first, then the column of the
`orderBy`:

```js
export const up = knex =>
  knex.schema.alterTable("comments", table => {
    table.index(["todo_id", "created_at"])
  })
```

### One parent has tens of thousands of rows

Say one todo has 50,000 comments. Without a `where`, Postgres reads only the 3
that k returns. This Include has a `where`, so k sends the window function, and
Postgres reads all 50,000:

```ts
const blockedId = 5

const todos = await k.findMany("todos", {
  fields: ["id", "title"],
  orderBy: { created_at: "desc" },
  limit: 10,
  include: {
    comments: {
      fields: ["id", "body"],
      where: { author_id: { not: blockedId } },
      orderBy: { created_at: "desc" },
      limit: 3,
      include: { author: { fields: ["id", "name"] } },
    },
  },
})
```

On Postgres, read the comments with a lateral join in knex, and let k add their
authors:

```ts
const blockedId = 5

const todos = await k.findMany("todos", {
  fields: ["id", "title"],
  orderBy: { created_at: "desc" },
  limit: 10,
})

const newestComments = await k
  .db("todos")
  .joinRaw(
    `cross join lateral (
      select id, todo_id, author_id, body, created_at
      from comments
      where todo_id = todos.id and author_id <> ?
      order by created_at desc
      limit 3
    ) as newest`,
    [blockedId]
  )
  .whereIn(
    "todos.id",
    todos.map(todo => todo.id)
  )
  .orderBy("newest.created_at", "desc")
  .select("newest.id", "newest.todo_id", "newest.author_id", "newest.body")

const comments = await k.include("comments", {
  rows: newestComments,
  include: { author: { fields: ["id", "name"] } },
})
// => [
//   {
//     id: 7,
//     todo_id: 4,
//     author_id: 3,
//     body: "Fixed it",
//     author: { id: 3, name: "Linus" },
//   },
//   …
// ]

const commentsByTodo = Map.groupBy(comments, comment => comment.todo_id)
```
