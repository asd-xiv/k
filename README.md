[![npm version](https://badge.fury.io/js/%40asd14%2Fk.svg)](https://badge.fury.io/js/%40asd14%2Fk)
![coverage](https://img.shields.io/badge/coverage-100%25-brightgreen)
![stage](https://img.shields.io/badge/stage-alpha-orange)

# @asd14/k

> Syntax sugar + typed reads and writes over knex.

> [!WARNING]\
> Alpha: don't use in production.

<!-- The features copy the code and the text above the 'should' rule of each
principle in docs/SPEC.md. Update them together -->

**🪶 Syntax sugar over knex**

```ts
const todosModel = {
  table: "todos",
  relations: {
    owner: { one: "users", on: ["owner_id", "id"] },
    comments: { many: "comments", on: ["id", "todo_id"] },
  },
} satisfies Model<"todos">

const commentsModel = {
  table: "comments",
  relations: {
    tags: {
      many: "tags",
      via: { table: "comment_tags", on: ["comment_id", "tag_slug"] },
      on: ["id", "slug"],
    },
  },
} satisfies Model<"comments">

const tagsModel = { table: "tags", primaryKey: "slug" } satisfies Model<"tags">

const k = buildK({ db, models: [todosModel, commentsModel, tagsModel] })
```

Model relations are plain objects. No classes, no decorators. `k.db` is your
knex instance and `k.include` adds relations to the rows of any knex query.

**🧩 Fully typed**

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
      fields: ["id", "body"],
      orderBy: { created_at: "desc" },
      limit: 3,
      include: { author: { fields: ["id", "name"] } },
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

The types check each column, relation and value, at any depth. It runs on
Postgres and SQLite, without raw SQL

**🔒 Zero data by default**

```ts
await k.updateMany("todos", {
  where: { owner_id: params.ownerId },
  data: { status: "done" },
  fields: ["id"],
})
// => [{ id: 4 }, { id: 5 }]
// or throws a KValidationError when ownerId is undefined, instead of updating
// every todo
```

Each read and write names the columns it returns, the primary key among them,
and each read of many rows a `limit`. A missing value throws, instead of
matching every row

**🧭 Complete and actionable errors**

```text
@asd14/k/findMany: 'created_at' in the orderBy of 'todos.comments' must be 'asc' or 'desc', got 'descending'
```

Each message names the function, the part at fault, what it accepts and the
value it got, so a person or an agent can fix the call without reading k's code

## Table of contents

<!-- vim-markdown-toc GFM -->

- [Install](#install)
- [Quick Start](#quick-start)
- [How to](#how-to)
  - [Filter rows](#filter-rows)
  - [Filter rows by their relations](#filter-rows-by-their-relations)
  - [Read one row](#read-one-row)
  - [Insert, update and delete rows](#insert-update-and-delete-rows)
  - [Page through rows](#page-through-rows)
  - [Count rows](#count-rows)
  - [Handle errors](#handle-errors)
  - [Time each query](#time-each-query)
  - [Write in a transaction](#write-in-a-transaction)
  - [Colocate each model with its feature](#colocate-each-model-with-its-feature)
  - [Add relations to the rows of a knex query](#add-relations-to-the-rows-of-a-knex-query)
  - [Relate through a junction table](#relate-through-a-junction-table)
  - [Store JSON in a column](#store-json-in-a-column)
  - [Write many rows in batches](#write-many-rows-in-batches)
  - [Find rows by a primary key other than `id`](#find-rows-by-a-primary-key-other-than-id)
- [Develop](#develop)
- [License](#license)

<!-- vim-markdown-toc -->

## Install

```sh
npm install @asd14/k knex pg
```

Install `better-sqlite3` in place of `pg` for SQLite.

> [!IMPORTANT]\
> `@asd14/k` needs Node 26.13 or later and knex 3

Add the use-asd14-k skill to a coding agent:

```sh
npx skills add asd-xiv/k/.ai
```

## Quick Start

1. **Declare the rows of each table**

   k reads the row type of each table from knex's `Tables` interface:

   ```ts
   // db.types.ts
   import type { Knex } from "knex"

   type User = {
     id: number
     name: string
     email: string
   }

   type Todo = {
     id: number
     owner_id: number
     title: string
     status: "open" | "done"
     created_at: string
     meta: { labels: string[] } | null
   }

   type Comment = {
     id: number
     todo_id: number
     author_id: number
     parent_id: number | null
     body: string
     status: "approved" | "pending"
     created_at: string
   }

   // The database sets `id`, so an insert may leave it out
   declare module "knex/types/tables.js" {
     interface Tables {
       users: Knex.CompositeTableType<User, Omit<User, "id">>
       todos: Knex.CompositeTableType<Todo, Omit<Todo, "id">>
       comments: Knex.CompositeTableType<Comment, Omit<Comment, "id">>
     }
   }
   ```

2. **Name the relations of each table**

   The model of a table names its relations. `on` names the column of the table,
   then the column of the related table:

   ```ts
   import type { Model } from "@asd14/k"

   const todosModel = {
     table: "todos",
     relations: {
       owner: { one: "users", on: ["owner_id", "id"] },
       comments: { many: "comments", on: ["id", "todo_id"] },
     },
   } satisfies Model<"todos">

   const commentsModel = {
     table: "comments",
     relations: {
       author: { one: "users", on: ["author_id", "id"] },
     },
   } satisfies Model<"comments">
   ```

   A relation's name must not be a column of its table.

3. **Build k**

   ```ts
   import { buildK } from "@asd14/k"
   import knex from "knex"

   const db = knex({ client: "pg", connection: process.env["DATABASE_URL"] })
   const k = buildK({ db, models: [todosModel, commentsModel] })
   ```

   Written inside the `buildK` call, `knex()` costs the type checker ~27,000
   type instantiations.

4. **Read the open todos of a user, each with its 2 newest comments**

   ```ts
   const todos = await k.findMany("todos", {
     fields: ["id", "title"],
     where: { owner_id: 1, status: "open" },
     orderBy: { created_at: "desc" },
     limit: 10,
     include: {
       comments: {
         fields: ["id", "body"],
         orderBy: { created_at: "desc" },
         limit: 2,
         include: { author: { fields: ["id", "name"] } },
       },
     },
   })
   // => [
   //   {
   //     id: 3,
   //     title: "Call mom",
   //     comments: [{ id: 4, body: "Say hi", author: { id: 2, name: "Grace" } }],
   //   },
   //   {
   //     id: 1,
   //     title: "Buy milk",
   //     comments: [
   //       { id: 3, body: "Spam", author: { id: 3, name: "Linus" } },
   //       { id: 2, body: "Yes, oat", author: { id: 1, name: "Ada" } },
   //     ],
   //   },
   // ]
   ```

   TypeScript types `todos` as:

   ```ts
   type Todos = {
     id: number
     title: string
     comments: {
       id: number
       body: string
       author: { id: number; name: string } | null
     }[]
   }[]
   ```

   - A `many` relation reads as an array, a `one` relation as a row or `null`
   - k reads each relation in one query, whatever the number of todos
   - Each `fields` must name the primary key of its table, eg. `id`
   - `findMany` and each `many` include require a `limit`
   - An include's `limit` counts the comments of each todo: `limit: 2` reads up
     to 2 per todo, not 2 in all

## How to

### Filter rows

Each key of `where` filters by a column. A row must match every key:

```ts
await k.findMany("comments", {
  fields: ["id", "body"],
  where: {
    todo_id: [1, 4],
    parent_id: { not: null },
    created_at: { gte: "2026-01-04T11:30" },
  },
  limit: 10,
})
// => [{ id: 7, body: "Fixed it" }]
```

| Value                                       | Matches                |
| :------------------------------------------ | :--------------------- |
| `5`                                         | `= 5`                  |
| `[1, 2]`                                    | `IN (1, 2)`            |
| `null`                                      | `IS NULL`              |
| `{ gt: 1 }`, `{ gte }`, `{ lt }`, `{ lte }` | `> 1`, `>=`, `<`, `<=` |
| `{ gte: 1, lt: 5 }`                         | `>= 1 AND < 5`         |
| `{ not: 5 }`                                | `<> 5`                 |
| `{ not: [1, 2] }`                           | `NOT IN (1, 2)`        |
| `{ not: null }`                             | `IS NOT NULL`          |

An include takes a `where` too, which filters its own rows.

> [!IMPORTANT]\
> A key set to `undefined` throws a [`KValidationError`](#handle-errors), so a
> missing value never matches every row. Leave the key out, or pass `null`

k has no `OR` and no `LIKE`. Read those rows with knex, then
[add their relations](#add-relations-to-the-rows-of-a-knex-query).

### Filter rows by their relations

Filter by a relation's name, with a `where` of the related table:

```ts
// Todos with an approved comment by user 3
await k.findMany("todos", {
  fields: ["id"],
  where: { comments: { some: { author_id: 3, status: "approved" } } },
  limit: 10,
})
// => [{ id: 4 }]

// Todos with a comment by Linus
await k.findMany("todos", {
  fields: ["id"],
  where: { comments: { some: { author: { name: "Linus" } } } },
  orderBy: { id: "asc" },
  limit: 10,
})
// => [{ id: 1 }, { id: 4 }]

// Todos without a comment by user 3
await k.findMany("todos", {
  fields: ["id"],
  where: { comments: { none: { author_id: 3 } } },
  orderBy: { id: "asc" },
  limit: 10,
})
// => [{ id: 2 }, { id: 3 }, { id: 5 }]
```

| `where`                                    | Keeps the rows              |
| :----------------------------------------- | :-------------------------- |
| `{ comments: { some: {} } }`               | with a comment              |
| `{ comments: { some: { author_id: 3 } } }` | with a comment by user 3    |
| `{ comments: { none: { author_id: 3 } } }` | without a comment by user 3 |
| `{ comments: { none: {} } }`               | without a comment           |
| `{ owner: { name: "Grace" } }`             | whose owner is Grace        |
| `{ owner: null }`                          | without an owner            |

- A `many` relation takes `some` or `none`
- A `one` relation takes the `where` of its row, or `null`
- The keys of one `some` or `none` match the same related row

### Read one row

`findOne` reads the first row, or `undefined`:

```ts
await k.findOne("todos", { fields: ["id", "title"], where: { owner_id: 3 } })
// => undefined
```

`getOne` reads the first row, or throws a [`KNotFoundError`](#handle-errors):

```ts
await k.getOne("todos", {
  fields: ["id", "title"],
  where: { id: 4 },
  include: { owner: { fields: ["id", "name"] } },
})
// => { id: 4, title: "Fix bug", owner: { id: 2, name: "Grace" } }
```

Both take the options of `findMany`, without `limit` and `offset`.

### Insert, update and delete rows

`create`, `createMany`, `updateOne` and `updateMany` require `fields`, and
return those columns of each row, as the database stored it, eg. the `id` it
generated. The database sends back only those columns:

```ts
await k.create("todos", {
  data: {
    owner_id: 3,
    title: "Ship k",
    status: "open",
    created_at: "2026-02-01",
    meta: null,
  },
  fields: ["id", "title"],
})
// => { id: 6, title: "Ship k" }

await k.createMany("users", {
  data: [
    { name: "Alan", email: "alan@example.com" },
    { name: "Barbara", email: "barbara@example.com" },
  ],
  fields: ["id", "name"],
})
// => [
//   { id: 4, name: "Alan" },
//   { id: 5, name: "Barbara" },
// ]
```

`updateOne` and `deleteOne` find the row by its primary key, and throw a
`KNotFoundError` when no row has it:

```ts
await k.updateOne("todos", {
  where: { id: 2 },
  data: { status: "open" },
  fields: ["id", "status"],
})
// => { id: 2, status: "open" }

await k.deleteOne("users", { where: { id: 5 } })
```

`updateMany` and `deleteMany` take a `where`, as `findMany` does:

```ts
await k.updateMany("comments", {
  where: { status: "pending" },
  data: { status: "approved" },
  fields: ["id", "status"],
})
// => [{ id: 3, status: "approved" }]

await k.deleteMany("comments", { where: { author: { name: "Linus" } } })
// => 2
```

> [!WARNING]\
> An empty `where` throws a `KValidationError`, so a missing filter never
> updates or deletes every row

### Page through rows

`orderBy` sorts by each key, in order. `offset` skips rows:

```ts
await k.findMany("todos", {
  fields: ["id", "title"],
  orderBy: { created_at: "asc" },
  limit: 2,
  offset: 2,
})
// => [{ id: 3, title: "Call mom" }, { id: 4, title: "Fix bug" }]
```

`limit: Infinity` reads every row:

```ts
await k.findMany("users", {
  fields: ["id", "name"],
  orderBy: { id: "asc" },
  limit: Infinity,
})
// => [{ id: 1, name: "Ada" }, { id: 2, name: "Grace" }, { id: 3, name: "Linus" }]
```

### Count rows

```ts
await k.count("users")
// => 3

await k.count("comments", { where: { status: "pending" } })
// => 1

await k.exists("todos", {
  where: { comments: { some: { author_id: 3 } }, status: "done" },
})
// => false
```

### Handle errors

Catch an error by its class:

```ts
import { KNotFoundError } from "@asd14/k"

try {
  await k.getOne("users", { fields: ["id", "name"], where: { id: 9 } })
} catch (error) {
  if (!(error instanceof KNotFoundError)) throw error

  console.log(error.message)
  // => @asd14/k/getOne: no 'users' row matches the where { id: Number }
}
```

| Error              | Thrown when                                                         |
| :----------------- | :------------------------------------------------------------------ |
| `KNotFoundError`   | `getOne`, `updateOne` or `deleteOne` finds no row                   |
| `KValidationError` | an option or a model is wrong, eg. an unknown relation              |
| `KError`           | the database returns what k cannot read, eg. no row after an insert |

- `KError` is the parent of the other two: catch it to handle any error k throws

k lets a database error through as the driver throws it, eg. a broken
constraint.

### Time each query

knex emits an event when each query starts and ends, but the event doesn't say
which k call sent the query. k adds the call to the query's `queryContext`, with
the `label` you give it, eg. a route's name:

```ts
import type { KQueryContext } from "@asd14/k"

type QueryEvent = {
  __knexQueryUid: string
  queryContext?: { k?: KQueryContext }
}

const startTimes = new Map<string, number>()

const logDuration = (_: unknown, query: QueryEvent) => {
  const startTime = startTimes.get(query.__knexQueryUid)
  startTimes.delete(query.__knexQueryUid)

  if (startTime !== undefined && query.queryContext?.k !== undefined) {
    console.log(query.queryContext.k, performance.now() - startTime)
  }
}

k.db.on("query", (query: QueryEvent) => {
  startTimes.set(query.__knexQueryUid, performance.now())
})
k.db.on("query-response", logDuration)
k.db.on("query-error", logDuration)

await k.findMany("todos", {
  label: "feed/list",
  fields: ["id", "title"],
  limit: 10,
  include: { comments: { fields: ["id", "body"], limit: 3 } },
})
// => { fn: "findMany", table: "todos", label: "feed/list" } 0.84
// => { fn: "findMany", table: "todos", include: "comments", label: "feed/list" } 0.61
```

- `include` is the path of relations the query reads, eg. `comments.author`
- Each read and write takes a `label` option
- Record the duration in a metric in place of `console.log`, eg. a Prometheus
  histogram split by `fn`, `table` and `label`
- knex never sends the `queryContext` to the database

### Write in a transaction

`k.transaction` runs a callback in a transaction, with a `k` bound to it:

```ts
const todo = await k.transaction(async trx => {
  const created = await trx.create("todos", {
    data: {
      owner_id: 3,
      title: "Ship k",
      status: "open",
      created_at: "2026-02-01",
      meta: null,
    },
    fields: ["id"],
  })

  await trx.create("comments", {
    data: {
      todo_id: created.id,
      author_id: 3,
      parent_id: null,
      body: "On it",
      status: "approved",
      created_at: "2026-02-01T10:00",
    },
    fields: ["id"],
  })

  return created
})
```

- The transaction commits when the callback resolves, and returns its value
- It rolls back when the callback throws, and rethrows the error
- A `trx.transaction` inside one runs in a savepoint: a throw undoes only its
  own writes
- On SQLite, `behavior: "immediate"` takes the write lock before the first read,
  eg. `k.transaction(callback, { behavior: "immediate" })`. A second writer then
  waits for the busy timeout, 5 seconds in better-sqlite3, where it would fail
  at its first write. Past the busy timeout, the transaction rejects with
  `SQLITE_BUSY`, and never calls the callback
- `trx.db` is the knex transaction, for a query k does not write

> [!WARNING]\
> Inside the callback, write on `trx`, never on `k`. On Postgres, a write on `k`
> stays saved when the transaction rolls back. On SQLite, it waits for a second
> connection until it times out

### Colocate each model with its feature

Keep the `Tables` entry and the model of each table in the folder of the feature
that owns it:

```text
├── db/
│   └── knexfile.js              # the knex config
└── src/
    ├── index.db.ts              # builds k from every model
    ├── users/
    │   └── users.model.ts
    ├── todos/
    │   ├── todos.model.ts       # the Tables entry, the model and its types
    │   └── db/
    │       └── find-open-todos.ts
    └── comments/
        └── comments.model.ts
```

1. **Declare the table and its model, in the feature's folder**

   ```ts
   // comments/comments.model.ts
   import type { Model } from "@asd14/k"
   import type { Knex } from "knex"

   //
   // Comment TS type, the same as the DB shape
   //

   const COMMENT_STATUSES = ["approved", "pending"] as const
   type CommentStatus = (typeof COMMENT_STATUSES)[number]

   type Comment = {
     id: number
     todo_id: number
     author_id: number
     parent_id: number | null
     body: string
     status: CommentStatus
     created_at: string
   }

   //
   // Knex Table registration, now both `k` and `knex` see the same types
   //

   type CommentInsert = Omit<Comment, "id">

   declare module "knex/types/tables.js" {
     interface Tables {
       comments: Knex.CompositeTableType<Comment, CommentInsert>
     }
   }

   //
   // K's relational syntax sugar
   //

   const commentsModel = {
     table: "comments",
     relations: {
       author: { one: "users", on: ["author_id", "id"] },
       replies: { many: "comments", on: ["id", "parent_id"] },
     },
   } satisfies Model<"comments">

   export { COMMENT_STATUSES, commentsModel }
   export type { Comment, CommentStatus }
   ```

   Define `CommentInsert` here: only this file knows which columns the database
   sets. Another file reads it as `Insertable<"comments">`, from `@asd14/k`

2. **Build k from every model**

   ```ts
   // index.db.ts
   import { buildK } from "@asd14/k"
   import knex from "knex"

   import { commentsModel } from "./comments/comments.model.ts"
   import KNEX_CONFIG from "../db/knexfile.js"
   import { todosModel } from "./todos/todos.model.ts"
   import { usersModel } from "./users/users.model.ts"

   const db = knex(KNEX_CONFIG)
   const k = buildK({ db, models: [commentsModel, todosModel, usersModel] })

   type AppK = typeof k

   export { k }
   export type { AppK }
   ```

3. **Write a long query as a function that takes `k` first**

   ```ts
   // todos/db/find-open-todos.ts
   import type { AppK } from "../../index.db.ts"

   /**
    * Find the open todos of a user, newest first, each with its 2 newest
    * comments and their authors
    */
   const findOpenTodos = (k: AppK, { ownerId }: { ownerId: number }) =>
     k.findMany("todos", {
       fields: ["id", "title"],
       where: { owner_id: ownerId, status: "open" },
       orderBy: { created_at: "desc" },
       limit: 10,
       include: {
         comments: {
           fields: ["id", "body"],
           orderBy: { created_at: "desc" },
           limit: 2,
           include: { author: { fields: ["id", "name"] } },
         },
       },
     })

   export { findOpenTodos }
   ```

   A caller passes the `k` of a transaction, eg. `trx`, to run it in one.

- A model names each related table by its name, so no feature folder imports
  another
- A table without relations, transforms or a primary key other than `id` needs
  no model, only its `Tables` entry
- Call k in place for a short query, eg.
  `k.deleteMany("comments", { where: { author: { name } } })`. A function would
  only repeat it
- [example/](example/) runs this layout on SQLite

### Add relations to the rows of a knex query

`k.include` reads the relations of rows that a knex query read, eg. with a
`LIKE`:

```ts
const rows = await k.db("todos").select("id", "title").where("title", "like", "%bug%")

await k.include("todos", {
  rows,
  include: {
    comments: { fields: ["id", "body"], orderBy: { id: "asc" }, limit: 1 },
  },
})
// => [{ id: 4, title: "Fix bug", comments: [{ id: 5, body: "Which bug?" }] }]
```

- The rows need the column each relation starts at, eg. `id` for `comments`
- `k.include` leaves the rows' own columns as the query read them, without the
  [`read` transforms](#store-json-in-a-column)

### Relate through a junction table

A comment has tags, through the `comment_tags` table:

```ts
import type { Knex } from "knex"

type Tag = {
  slug: string
  name: string
}

type CommentTag = {
  id: number
  comment_id: number
  tag_slug: string
}

declare module "knex/types/tables.js" {
  interface Tables {
    tags: Tag
    comment_tags: Knex.CompositeTableType<CommentTag, Omit<CommentTag, "id">>
  }
}
```

Name the junction table in `via`, and the primary key of `tags`, which is not
`id`:

```ts
const commentsModel = {
  table: "comments",
  relations: {
    tags: {
      many: "tags",
      via: { table: "comment_tags", on: ["comment_id", "tag_slug"] },
      on: ["id", "slug"],
    },
  },
} satisfies Model<"comments">

const tagsModel = {
  table: "tags",
  primaryKey: "slug",
} satisfies Model<"tags">
```

```ts
await k.findMany("comments", {
  fields: ["id", "body"],
  where: { todo_id: 4 },
  orderBy: { id: "asc" },
  limit: 10,
  include: { tags: { fields: ["slug", "name"], orderBy: { name: "asc" }, limit: 5 } },
})
// => [
//   { id: 5, body: "Which bug?", tags: [{ slug: "bug", name: "Bug" }, { slug: "question", name: "Question" }] },
//   { id: 6, body: "The login one", tags: [{ slug: "bug", name: "Bug" }] },
//   { id: 7, body: "Fixed it", tags: [] },
// ]
```

- `via.on` names the column of the junction table that points to this table,
  then the one that points to the related table
- `on` names the column of this table, then the column of the related table, as
  in any relation
- Give the junction table its own `id`, and keep the pair of columns unique.
  Other tables can then point to a link by its `id`, and `updateOne` and
  `deleteOne` can find it

### Store JSON in a column

`transforms` turns a column's value into what the database stores, and back.
`buildK` calls it with `"postgresql"` for `pg` or `"sqlite3"` for
`better-sqlite3`, and each `k.transaction` calls it again:

```ts
const todosModel = {
  table: "todos",
  // node-postgres parses the jsonb it reads, but writes an array as a
  // Postgres array, which jsonb rejects. SQLite stores and returns text
  transforms: dialect => ({
    meta:
      dialect === "postgresql"
        ? { write: JSON.stringify }
        : { write: JSON.stringify, read: JSON.parse },
  }),
} satisfies Model<"todos">
```

```ts
await k.findOne("todos", { fields: ["id", "title", "meta"], where: { id: 3 } })
// => { id: 3, title: "Call mom", meta: { labels: ["family", "home"] } }
```

- `write` runs on the `data` of each write, never on a `where`
- `read` runs on each row k reads
- k skips `null` and `undefined`, so a nullable column stays SQL `NULL`

### Write many rows in batches

`batch` splits a write into statements of `size` rows. Each batch is saved as it
runs. A failed batch throws, and the ones before it stay saved:

```ts
await k.updateMany("todos", {
  where: { status: "open" },
  data: { status: "done" },
  fields: ["id"],
  batch: {
    size: 2,
    onComplete: rows => {
      console.log(`Closed ${rows.length} todos`)
    },
  },
})
// logs "Closed 2 todos" twice
```

`onError` works as a `catch` for each batch. A failed batch undoes only itself,
and the next one runs:

```ts
// Todos 1, 3 and 4 have comments, so the database rejects their delete
await k.deleteMany("todos", {
  where: { status: "done" },
  batch: {
    size: 2,
    onError: (_error, ids) => {
      console.log(`Kept todos ${ids.join(", ")}`)
    },
  },
})
// logs "Kept todos 1, 2", then "Kept todos 3, 4"
// => 1
```

- For all or nothing, call the function on the `trx` of a `k.transaction`,
  without `onError`: a failed batch undoes the whole transaction
- `createMany` takes a `batch` too. Its `onError` receives the rows of the batch
  in place of their ids
- k waits for each callback. An error that one throws stops the write, and the
  call throws it
- A batched update or delete reads the ids of the rows that match first, then
  writes the rows of each batch that still match the `where`
- A batched update or delete needs a primary key of one column

### Find rows by a primary key other than `id`

`primaryKey` names the column that identifies a row. Each `fields` must name it,
and `updateOne`, `deleteOne` and a batched write find a row by it:

```ts
const tagsModel = {
  table: "tags",
  primaryKey: "slug",
} satisfies Model<"tags">
```

```ts
await k.updateOne("tags", {
  where: { slug: "bug" },
  data: { name: "Bugs" },
  fields: ["slug", "name"],
})
// => { slug: "bug", name: "Bugs" }
```

## Develop

```text
k/
├── .ai/skills/        # the use-asd14-k skill
├── .docker/           # the Postgres of the integration tests
├── example/           # a small todo app, the tests run on its tables and rows
└── src/
    ├── build-k.ts     # binds each function to a knex instance and the models
    ├── context.ts     # reads the models
    ├── dialects/      # what k does differently on Postgres and SQLite
    ├── reads/         # findMany, findOne, getOne, include, count, exists
    ├── writes/        # create, update and delete, of one row or many
    └── utils/         # what the reads and the writes share, eg. where
```

| Script                     | Does                                                                                |
| :------------------------- | :---------------------------------------------------------------------------------- |
| `npm run unit-test`        | Runs the tests on an in-memory SQLite                                               |
| `npm run integration-test` | Starts Postgres 19 in Docker, on port 5434, and runs the tests on it                |
| `npm run stop:db`          | Stops the Postgres of the integration tests                                         |
| `npm run type-test`        | Runs the type tests                                                                 |
| `npm run coverage`         | Runs the tests on SQLite, then on Postgres, and fails under 100% coverage of either |

A test runs on both databases. Name it `*.postgresql.test.ts` or
`*.sqlite3.test.ts` to run it on one.

Run the example:

```sh
node --conditions=@asd14/k/source example/src/index.ts
```

## License

MIT
