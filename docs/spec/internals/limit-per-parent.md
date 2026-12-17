# Limit a `many` Include per parent

`limit: 3` on the `comments` Include asks for 3 comments per todo. A `LIMIT 3`
on the comments query keeps 3 comments in total, so k needs another SQL shape.
Two shapes work: a window function and a lateral join. k sends the window
function, because its worst case costs less, see [The trade](#the-trade).

Both shapes below read the comments of this call:

```ts
await k.findMany("todos", {
  fields: ["id", "title"],
  where: { id: [4, 1] },
  orderBy: { created_at: "desc" },
  limit: 10,
  include: {
    comments: {
      fields: ["body"],
      where: { author: { name: "Ada" } },
      orderBy: { created_at: "desc" },
      limit: 3,
    },
  },
})
```

## The window function, which k sends

```sql
select *
from (
  select
    "comments"."body",
    "comments"."todo_id" as "k_link",
    row_number() over (
      partition by "comments"."todo_id"
      order by "comments"."created_at" desc
    ) as "k_rank"
  from "comments"
  where exists (
      select 1
      from "users" as "k_author"
      where "k_author"."id" = "comments"."author_id"
        and "k_author"."name" = 'Ada'
    )
    and "comments"."todo_id" in (4, 1)
) as "k_ranked"
where "k_rank" > 0 and "k_rank" <= 3
order by "k_rank" asc
```

```text
read every comment Ada wrote on todos 4 and 1, in one pass
number the comments of each todo, newest first
keep the comments numbered 1 to 3
```

## The lateral join, which k refuses

It reads the todos too, to run the comments query once per todo:

```sql
select "c"."body", "p"."id" as "k_link"
from "todos" as "p"
cross join lateral (
  select "comments"."body"
  from "comments"
  where "comments"."todo_id" = "p"."id"
    and exists (
      select 1
      from "users" as "k_author"
      where "k_author"."id" = "comments"."author_id"
        and "k_author"."name" = 'Ada'
    )
  order by "comments"."created_at" desc
  limit 3
) as "c"
where "p"."id" in (4, 1)
```

```text
for each of todos 4 and 1
  walk its comments, newest first
  keep each one Ada wrote, and stop at 3
```

## The trade

Each cell is the time Postgres 19 takes to run the comments query, the median of
5 runs. The data is `bench/seed-large.sql`: 1,000 users, 100,000 todos,
1,000,000 comments, and an index on `comments (todo_id, created_at)`.

For 1,000 todos, with the 3 newest comments of each:

| The comments' `where`                     | Window function | Lateral join |
| :---------------------------------------- | --------------: | -----------: |
| none                                      |        13.24 ms |      4.70 ms |
| `{ author_id: { not: 2 } }`, keeps 99.9%  |        12.67 ms |      4.19 ms |
| `{ author_id: 2 }`, keeps 0.1%            |         1.44 ms |    149.62 ms |
| `{ author: { name: "Ada" } }`, keeps 0.1% |         1.29 ms |    197.75 ms |

For 10 todos, with the 3 newest comments of each, and no `where`:

| The data                             | Window function | Lateral join |
| :----------------------------------- | --------------: | -----------: |
| one of the todos has 50,000 comments |        19.55 ms |      0.13 ms |
| no index on `comments.todo_id`       |        32.75 ms |    377.20 ms |

- The window function runs the query once for all the todos. Its cost grows with
  the number of their comments that pass the `where`
- The lateral join runs the query once per todo
  - It stops after 3 comments when two things hold: the `where` keeps most
    comments, and an index starts with the Link column, then the sort column,
    eg. `comments (todo_id, created_at)`. So it wins without a `where`, with a
    `where` that keeps most comments, and on a todo with 50,000 comments
  - When the `where` keeps few comments, it walks every comment of each todo
  - It repeats the work of the `where` once per todo, eg. it reads the 1,000
    users 1,000 times to find Ada
  - Without an index on the Link column, it reads the whole `comments` Table
    once per todo

**Why**:

- An app's Include usually has a `where`, and it often keeps few rows, eg. one
  author's comments. With such a `where`, the lateral join costs over 100 times
  the window function
- k cannot see how many rows a `where` keeps, or which indexes the app has, so
  it cannot pick a shape per read
- The window function's worst case is one pass over the comments of the fetched
  todos
- The lateral join's worst case adds the work of the `where` once per todo, or,
  without an index on the Link column, a pass over the whole `comments` Table
  once per todo
- SQLite has no `LATERAL`, so the window function runs on both dialects

**Effects**:

- A todo with many comments costs a pass over all of them, eg. 20 ms for 50,000.
  For such a read, read the comments with a lateral join on `k.db`, then add
  their Relations with `k.include`
- Without an index on the Link column, eg. `comments (todo_id)`, the one pass
  reads the whole `comments` Table
