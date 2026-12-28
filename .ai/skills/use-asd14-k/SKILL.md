---
name: use-asd14-k
description: |
  Reads rows with their relations, and writes rows, through @asd14/k, a typed
  layer over knex. Use when the project's package.json has @asd14/k, or the
  code imports from "@asd14/k". Do not use for a schema, a migration or a seed:
  knex has them.
metadata:
  version: "0.1.0"
---

@asd14/k is syntax sugar + typed reads and writes over knex, like the `findMany`
and `include` of Prisma's client. It does not write schemas, migrations or
seeds: knex has them.

## Features

<!-- sh41: copied from the code and the text above the 'should' rule of each
principle in docs/SPEC.md, as the features of README.md are. Update the three
together -->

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

## TL;DR

**Install**:

```sh
npm install @asd14/k knex pg # better-sqlite3 in place of pg, for SQLite
```

- k needs Node 26.13 or later, and knex 3

**Declare each table and its model, in the folder of its feature**:

```ts
// todos/todos.model.ts
import type { Knex } from "knex"
import type { Model } from "@asd14/k"

const TODO_STATUSES = ["open", "done"] as const
type TodoStatus = (typeof TODO_STATUSES)[number]

type Todo = {
  id: number
  owner_id: number
  title: string
  status: TodoStatus
  meta: { labels: string[] } | null
}

type TodoInsert = Omit<Todo, "id"> // the database sets id

declare module "knex/types/tables.js" {
  interface Tables {
    todos: Knex.CompositeTableType<Todo, TodoInsert>
  }
}

const todosModel = {
  table: "todos",
  transforms: dialect => ({
    meta:
      dialect === "postgresql"
        ? { write: JSON.stringify }
        : { write: JSON.stringify, read: JSON.parse },
  }),
  relations: {
    owner: { one: "users", on: ["owner_id", "id"] }, // its row, or null
    comments: { many: "comments", on: ["id", "todo_id"] },
  },
} satisfies Model<"todos">

export { TODO_STATUSES, todosModel }
export type { Todo, TodoStatus }
```

```ts
// comments/comments.model.ts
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

// tags/tags.model.ts
const tagsModel = { table: "tags", primaryKey: "slug" } satisfies Model<"tags">
```

- `on` names the column of the table, then the column of the related table.
  `via.on` names the column of the junction table that points to this table,
  then the one that points to the related table
- node-postgres parses the `jsonb` it reads, but writes an array as a Postgres
  array, which `jsonb` rejects. SQLite returns text
- Import a row's type, eg. `Todo`, from its model file. For the other types, use
  `Insertable<"todos">` and `Updateable<"todos">` from `@asd14/k`

**Build k**:

```ts
// index.db.ts
import knex from "knex"
import { buildK } from "@asd14/k"

import { commentsModel } from "./comments/comments.model.ts"
import { tagsModel } from "./tags/tags.model.ts"
import { todosModel } from "./todos/todos.model.ts"
import { usersModel } from "./users/users.model.ts"

const db = knex(KNEX_CONFIG)
const k = buildK({ db, models: [commentsModel, tagsModel, todosModel, usersModel] })
type AppK = typeof k // a function that takes k
await k.db.destroy() // so a script can exit
```

**Read**:

```ts
await k.findMany("todos", {
  fields: ["id", "title"],
  where: { status: "open" },
  orderBy: { created_at: "desc", id: "asc" }, // by each key, in order
  limit: 10, // Infinity reads every row
  offset: 20,
  include: {
    owner: { fields: ["id", "name"] },
    comments: { fields: ["id", "body"], orderBy: { created_at: "desc" }, limit: 3 }, // 3 per todo
  },
})
// => { id: number; title: string; owner: { id: number; name: string } | null; comments: { id: number; body: string }[] }[]

await k.findOne("todos", { fields: ["id", "title"], where: { owner_id: 3 } }) // or undefined
await k.getOne("todos", { fields: ["id", "title"], where: { id: 3 } }) // or a KNotFoundError
await k.count("comments", { where: { status: "pending" } }) // => number
await k.exists("todos", { where: { status: "done" } }) // => boolean

const rows = await k.db("todos").select("id").where("title", "like", "%bug%")
await k.include("todos", { rows, include: { comments: { fields: ["id", "body"], limit: 1 } } })
```

- Each read and each include requires `fields`, with the primary key of its
  table. `findMany` and each `many` include require a `limit`
- The rows `k.include` takes need the column each relation starts at

**Filter**:

```ts
await k.findMany("comments", {
  fields: ["id"],
  where: { todo_id: [1, 4], parent_id: { not: null }, created_at: { gte: "2026-01-04" } },
  limit: 10,
})
await k.count("todos", {
  where: {
    comments: { some: { author: { name: "Linus" } } }, // or none, to any depth
    owner: { name: "Grace" }, // or null, for no row
  },
})
```

- A row must match every key

**Write**:

```ts
await k.createMany("users", {
  data: [{ name: "Alan", email: "alan@example.com" }],
  fields: ["id"],
})
// => [{ id: 4 }], as the database stored it
await k.updateOne("todos", { where: { id: 2 }, data: { status: "open" }, fields: ["id"] })
await k.deleteOne("todos", { where: { id: 2 } }) // both throw a KNotFoundError when no row has the id
await k.deleteMany("comments", { where: { author: { name: "Linus" } } }) // => the count
await k.transaction(async trx => trx.create("todos", { data, fields: ["id"] }))
// trx is k, bound to the transaction. It commits when the callback resolves, and rolls back when it throws
// Write on trx, never on k: a write on k stays outside the transaction
await k.updateMany("todos", {
  where: { status: "open" },
  data: { status: "done" },
  fields: ["id"],
  batch: {
    size: 500, // the most rows per statement
    onError: (error, ids) => log(error, ids), // skips a failed batch. Without it, the call throws
  },
})
// On k, each batch is saved as it runs. For all or nothing, call it on the trx of a k.transaction
```

**Handle errors**:

```ts
import { KNotFoundError } from "@asd14/k"

try {
  await k.getOne("todos", { fields: ["id"], where: { id: 9 } })
} catch (error) {
  if (!(error instanceof KNotFoundError)) throw error
}
```

- `KError` is the parent of `KNotFoundError` and `KValidationError`
- Read the fix in an error's message:\
  `@asd14/k/findMany: 'created_at' in the orderBy of 'todos.comments' must be 'asc' or 'desc', got 'descending'`

**Time each query**:

```ts
k.db.on("query-response", (rows, query) => log(query.queryContext?.k))
await k.findMany("todos", { label: "feed/list", fields: ["id", "title"], limit: 10 })
// logs { fn: "findMany", table: "todos", label: "feed/list" }
```

- knex's `query` and `query-error` events get it too. The query of an include
  adds its path, eg. `include: "comments"`

## Conventions

- Never set a `where` key to `undefined`, eg. from an unset parameter: it throws
  a `KValidationError`. Leave the key out, or pass `null`
- Never name a relation after a column of its table
- Junction tables must have their own `id` field, eg.
  `comment_tags (id, comment_id, tag_slug)`. Other data, eg. an event, then
  points to the link by its `id`, and `updateOne` and `deleteOne` find it
  - Keep the pair of columns unique
- Keep the `Tables` entry, the model and the types of each table in the folder
  of the feature that owns it, eg. `comments/comments.model.ts`, typed with
  `satisfies Model<"comments">`
  - Define the insert type there, eg. `CommentInsert`: only that file knows
    which columns the database sets
  - Build k once, from every model, eg. in `index.db.ts`
- Call k in place for a short query. Write a function that takes `k` first only
  for a long one, so a caller can pass the `k` of a transaction
- Run a query k does not cover on `k.db`, eg. `OR`, `LIKE`, aggregates and
  joined columns. Then add the relations of its rows with `k.include`

## Index

If you are unsure about a topic, read the docs below that cover it, instead of
answering on a guess.

Paths are relative to the package root: the k repo, or `node_modules/@asd14/k/`
in a project.

- `README.md`
- `docs/SPEC.md`
- `docs/spec/why.md`
- `docs/spec/vocabulary.md`
- `docs/spec/flow.md`

**`docs/spec/contract/`**:

- `build-k.md`
- `where.md`
- `reads.md`
- `writes.md`
- `errors.md`
- `labels.md`
