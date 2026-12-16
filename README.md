# @asd14/k

> Syntax sugar + typed reads and writes over knex.

**🧩 A nested typed read in one declarative call**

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

It runs on Postgres and SQLite, without raw SQL

**🔗 Relations as plain objects**

```ts
const models = {
  todos: {
    relations: {
      owner: { one: "users", on: ["owner_id", "id"] },
      comments: { many: "comments", on: ["id", "todo_id"] },
    },
  },
  comments: {
    relations: {
      tags: {
        many: "tags",
        via: { table: "comment_tags", on: ["comment_id", "tag_slug"] },
        on: ["id", "slug"],
      },
    },
  },
} satisfies Models
```

Each relation names the related table: `one`, `many`, or `many` through a
junction table. No classes, no decorators

**🪶 knex underneath**\
`k.db` is your knex instance, and `k.include` adds relations to the rows of any
knex query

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
   import type { Models } from "@asd14/k"

   const models = {
     todos: {
       relations: {
         owner: { one: "users", on: ["owner_id", "id"] },
         comments: { many: "comments", on: ["id", "todo_id"] },
       },
     },
     comments: {
       relations: {
         author: { one: "users", on: ["author_id", "id"] },
       },
     },
   } satisfies Models
   ```

   A relation's name must not be a column of its table.

3. **Build k**

   ```ts
   import { buildK } from "@asd14/k"
   import knex from "knex"

   const k = buildK({
     db: knex({ client: "pg", connection: process.env["DATABASE_URL"] }),
     models,
   })
   ```

4. **Read the open todos of a user, each with its 2 newest comments**

   ```ts
   const todos = await k.findMany("todos", {
     fields: ["id", "title"],
     where: { owner_id: 1, status: "open" },
     orderBy: { created_at: "desc" },
     limit: 10,
     include: {
       comments: {
         fields: ["body"],
         orderBy: { created_at: "desc" },
         limit: 2,
         include: { author: { fields: ["name"] } },
       },
     },
   })
   // => [
   //   {
   //     id: 3,
   //     title: "Call mom",
   //     comments: [{ body: "Say hi", author: { name: "Grace" } }],
   //   },
   //   {
   //     id: 1,
   //     title: "Buy milk",
   //     comments: [
   //       { body: "Spam", author: { name: "Linus" } },
   //       { body: "Yes, oat", author: { name: "Ada" } },
   //     ],
   //   },
   // ]
   ```

   TypeScript types `todos` as:

   ```ts
   type Todos = {
     id: number
     title: string
     comments: { body: string; author: { name: string } | null }[]
   }[]
   ```

   - A `many` relation reads as an array, a `one` relation as a row or `null`
   - k reads each relation in one query, whatever the number of todos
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
await k.findOne("todos", { fields: ["title"], where: { owner_id: 3 } })
// => undefined
```

`getOne` reads the first row, or throws a [`KNotFoundError`](#handle-errors):

```ts
await k.getOne("todos", {
  fields: ["title"],
  where: { id: 4 },
  include: { owner: { fields: ["name"] } },
})
// => { title: "Fix bug", owner: { name: "Grace" } }
```

Both take the options of `findMany`, without `limit` and `offset`.

### Insert, update and delete rows

`create` and `createMany` return the rows as the database stored them:

```ts
await k.create("todos", {
  data: {
    owner_id: 3,
    title: "Ship k",
    status: "open",
    created_at: "2026-02-01",
    meta: null,
  },
})
// => {
//   id: 6,
//   owner_id: 3,
//   title: "Ship k",
//   status: "open",
//   created_at: "2026-02-01",
//   meta: null,
// }

await k.createMany("users", {
  data: [
    { name: "Alan", email: "alan@example.com" },
    { name: "Barbara", email: "barbara@example.com" },
  ],
})
// => [
//   { id: 4, name: "Alan", email: "alan@example.com" },
//   { id: 5, name: "Barbara", email: "barbara@example.com" },
// ]
```

`updateOne` and `deleteOne` find the row by its primary key, and throw a
`KNotFoundError` when no row has it:

```ts
await k.updateOne("todos", { where: { id: 2 }, data: { status: "open" } })
// => {
//   id: 2,
//   owner_id: 1,
//   title: "Write report",
//   status: "open",
//   created_at: "2026-01-02",
//   meta: null,
// }

await k.deleteOne("users", { where: { id: 5 } })
```

`updateMany` and `deleteMany` take a `where`, as `findMany` does:

```ts
await k.updateMany("comments", {
  where: { status: "pending" },
  data: { status: "approved" },
})
// => [
//   {
//     id: 3,
//     todo_id: 1,
//     author_id: 3,
//     parent_id: null,
//     body: "Spam",
//     status: "approved",
//     created_at: "2026-01-01T12:00",
//   },
// ]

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
  fields: ["title"],
  orderBy: { created_at: "asc" },
  limit: 2,
  offset: 2,
})
// => [{ title: "Call mom" }, { title: "Fix bug" }]
```

`limit: Infinity` reads every row:

```ts
await k.findMany("users", {
  fields: ["name"],
  orderBy: { id: "asc" },
  limit: Infinity,
})
// => [{ name: "Ada" }, { name: "Grace" }, { name: "Linus" }]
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
  await k.getOne("users", { fields: ["name"], where: { id: 9 } })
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
  })

  return created
})
```

- The transaction commits when the callback resolves, and returns its value
- It rolls back when the callback throws, and rethrows the error
- A `trx.transaction` inside one runs in a savepoint: a throw undoes only its
  own writes
- `trx.db` is the knex transaction, for a query k does not write

### Colocate each model with its feature

Keep the `Tables` entry and the model of each table in the folder of the feature
that owns it:

```text
src/
├── db.ts                        # builds k from every model
├── db/
│   └── knexfile.js              # the knex config
├── users/
│   └── users.model.ts
├── todos/
│   ├── todos.model.ts           # the Tables entry and the model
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
       comments: Knex.CompositeTableType<Comment, Omit<Comment, "id">>
     }
   }

   const commentsModel = {
     relations: {
       author: { one: "users", on: ["author_id", "id"] },
       replies: { many: "comments", on: ["id", "parent_id"] },
     },
   } satisfies Model<"comments">

   export { commentsModel }
   export type { Comment }
   ```

2. **Build k from every model**

   ```ts
   // db.ts
   import { buildK } from "@asd14/k"
   import knex from "knex"

   import { commentsModel } from "./comments/comments.model.ts"
   import KNEX_CONFIG from "./db/knexfile.js"
   import { todosModel } from "./todos/todos.model.ts"
   import { usersModel } from "./users/users.model.ts"

   const models = {
     comments: commentsModel,
     todos: todosModel,
     users: usersModel,
   }

   const k = buildK({ db: knex(KNEX_CONFIG), models })

   type AppK = typeof k

   export { k }
   export type { AppK }
   ```

3. **Write a long query as a function that takes `k` first**

   ```ts
   // todos/db/find-open-todos.ts
   import type { AppK } from "../../db.ts"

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
           fields: ["body"],
           orderBy: { created_at: "desc" },
           limit: 2,
           include: { author: { fields: ["name"] } },
         },
       },
     })

   export { findOpenTodos }
   ```

   A caller passes the `k` of a transaction, eg. `trx`, to run it in one.

- A model names each related table by its name, so no feature folder imports
  another
- A table without relations needs no model, only its `Tables` entry
- Call k in place for a short query, eg.
  `k.deleteMany("comments", { where: { author: { name } } })`. A function would
  only repeat it
- [examples/](examples/) runs this layout on SQLite

### Add relations to the rows of a knex query

`k.include` reads the relations of rows that a knex query read, eg. with a
`LIKE`:

```ts
const rows = await k.db("todos").select("id", "title").where("title", "like", "%bug%")

await k.include("todos", rows, {
  comments: { fields: ["body"], orderBy: { id: "asc" }, limit: 1 },
})
// => [{ id: 4, title: "Fix bug", comments: [{ body: "Which bug?" }] }]
```

- The rows need the column each relation starts at, eg. `id` for `comments`
- `k.include` leaves the rows' own columns as the query read them, without the
  [`read` transforms](#store-json-in-a-column)

### Relate through a junction table

A comment has tags, through the `comment_tags` table:

```ts
type Tag = {
  slug: string
  name: string
}

type CommentTag = {
  comment_id: number
  tag_slug: string
}

declare module "knex/types/tables.js" {
  interface Tables {
    tags: Tag
    comment_tags: CommentTag
  }
}
```

Name the junction table in `via`:

```ts
const models = {
  comments: {
    relations: {
      tags: {
        many: "tags",
        via: { table: "comment_tags", on: ["comment_id", "tag_slug"] },
        on: ["id", "slug"],
      },
    },
  },
} satisfies Models
```

```ts
await k.findMany("comments", {
  fields: ["body"],
  where: { todo_id: 4 },
  orderBy: { id: "asc" },
  limit: 10,
  include: { tags: { fields: ["name"], orderBy: { name: "asc" }, limit: 5 } },
})
// => [
//   { body: "Which bug?", tags: [{ name: "Bug" }, { name: "Question" }] },
//   { body: "The login one", tags: [{ name: "Bug" }] },
//   { body: "Fixed it", tags: [] },
// ]
```

- `via.on` names the column of the junction table that points to this table,
  then the one that points to the related table
- `on` names the column of this table, then the column of the related table, as
  in any relation

### Store JSON in a column

`transforms` turns a column's value into what the database stores, and back.
`buildK` calls it once, with `"postgresql"` for `pg` or `"sqlite3"` for
`better-sqlite3`:

```ts
const models = {
  todos: {
    // node-postgres parses the jsonb it reads, but writes an array as a
    // Postgres array, which jsonb rejects. SQLite stores and returns text
    transforms: dialect => ({
      meta:
        dialect === "postgresql"
          ? { write: JSON.stringify }
          : { write: JSON.stringify, read: JSON.parse },
    }),
  },
} satisfies Models
```

```ts
await k.findOne("todos", { fields: ["title", "meta"], where: { id: 3 } })
// => { title: "Call mom", meta: { labels: ["family", "home"] } }
```

- `write` runs on the `data` of each write, never on a `where`
- `read` runs on each row k reads
- k skips `null` and `undefined`, so a nullable column stays SQL `NULL`

### Write many rows in batches

`batchSize` splits a write into statements of that many rows. All batches run in
one transaction, so a failed batch undoes them all:

```ts
await k.updateMany("todos", {
  where: { status: "open" },
  data: { status: "done" },
  batchSize: 2,
  onBatchComplete: rows => {
    console.log(`Closed ${rows.length} todos`)
  },
})
// logs "Closed 2 todos" twice
```

With `onBatchError`, each batch runs in a transaction of its own. A failed batch
undoes only itself, and the next batch runs. Rethrow to stop:

```ts
// Todos 1, 3 and 4 have comments, so the database rejects their delete
await k.deleteMany("todos", {
  where: { status: "done" },
  batchSize: 2,
  onBatchError: (_error, ids) => {
    console.log(`Kept todos ${ids.join(", ")}`)
  },
})
// logs "Kept todos 1, 2", then "Kept todos 3, 4"
// => 1
```

- `createMany` takes the same options. Its `onBatchError` receives the rows of
  the batch in place of their ids
- A batched update or delete reads the ids of the rows that match first, then
  writes the rows of each batch that still match the `where`
- A batched update or delete needs a primary key of one column

### Find rows by a primary key other than `id`

`primaryKey` names the column `updateOne`, `deleteOne` and a batched write find
a row by:

```ts
const models = {
  tags: { primaryKey: "slug" },
} satisfies Models
```

```ts
await k.updateOne("tags", { where: { slug: "bug" }, data: { name: "Bugs" } })
// => { slug: "bug", name: "Bugs" }
```

## Develop

```text
k/
├── .ai/skills/        # the use-asd14-k skill
├── .docker/           # the Postgres of the integration tests
├── examples/          # the todos of this README, one folder per feature
└── src/
    ├── build-k.ts     # binds each function to a knex instance and the models
    ├── context.ts     # reads the models
    ├── find/          # findMany, findOne, getOne, include
    ├── create/        # create, createMany
    ├── update/        # updateOne, updateMany
    ├── delete/        # deleteOne, deleteMany
    ├── count/         # count, exists
    └── utils/         # where, a limit per group, batches
```

| Script                     | Does                                                                 |
| :------------------------- | :------------------------------------------------------------------- |
| `npm run unit-test`        | Runs the tests on an in-memory SQLite                                |
| `npm run integration-test` | Starts Postgres 19 in Docker, on port 5434, and runs the tests on it |
| `npm run stop:db`          | Stops the Postgres of the integration tests                          |
| `npm run type-test`        | Runs the type tests                                                  |
| `npm run coverage`         | Runs the unit tests, and fails under 100% coverage                   |

Run the examples:

```sh
node --conditions=@asd14/k/source examples/queries.ts
```

## License

MIT
