---
version: 0.9.0
status: ready
stage: alpha
---

# @asd14/k project specification

> Syntax sugar + typed reads and writes over knex.

The problem k solves is in [docs/spec/why.md](spec/why.md). Its terms are in
[docs/spec/vocabulary.md](spec/vocabulary.md).

## Table of contents

<!-- vim-markdown-toc GFM -->

- [Principles](#principles)
  - [1. 🪶 Syntax sugar over knex](#1--syntax-sugar-over-knex)
  - [2. 🧩 Fully typed](#2--fully-typed)
  - [3. 🔒 Zero data by default](#3--zero-data-by-default)
  - [4. 🧭 Complete and actionable errors](#4--complete-and-actionable-errors)
- [Install](#install)
- [Pages](#pages)
- [Non-goals (refuses)](#non-goals-refuses)
- [Assumptions](#assumptions)

<!-- vim-markdown-toc -->

## Principles

<!-- README.md and the use-asd14-k skill copy the code and the text above the
'should' rule of each principle, as their features. Update the three together
-->

### 1. 🪶 Syntax sugar over knex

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

k should add only what knex cannot type or nest: Relations, typed results and
filters by Relation. Anything else stays a knex call.

```text
k.findMany, k.include → knex → driver
k.db                  → knex → driver
```

**Why**:

- knex already writes the SQL of each dialect
- A reader who knows knex can read the SQL of any k call

**Effects**:

- A query k does not cover runs on `k.db`, and `k.include` adds its Relations,
  see [Non-goals](#non-goals-refuses)
- A database error reaches the caller as the driver throws it, see
  [errors.md](spec/contract/errors.md#contract)

### 2. 🧩 Fully typed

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

Every call should take its types from knex's `Tables` interface. k should
declare no type of its own for a table.

**Why**:

- One declaration per table serves k and knex's own query builder
- A typo fails in the editor, at any depth of a read, instead of in production.
  Of the tools [why.md](spec/why.md#why-not-another-tool) compares, only k,
  Kysely and MikroORM catch all 16 of its type mistakes

**Effects**:

- The result type of a read holds the `fields` and the Includes it names, at any
  depth, see [reads.md](spec/contract/reads.md#contract)
- A table whose primary key is `id` works in every function without a Model, see
  [build-k.md](spec/contract/build-k.md#contract)
- `create` takes the insert type `Tables` declares, eg. without `id`, see
  [writes.md](spec/contract/writes.md#contract)
- The types check every column k takes against the row type: in `fields`,
  `where`, `orderBy`, a Relation's `on` and `transforms`

### 3. 🔒 Zero data by default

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

A call should touch and return only the rows and columns the caller names, and a
missing value should never widen it.

**Why**:

- Each column and row the caller doesn't use costs the database work, and the
  network a transfer
- A route can't pass on a column it didn't ask for, eg. a `password_hash` it
  forwards to the client
- A later call can't update or delete a row read without its primary key
- A read without a limit grows with its table, so a route that is fast on test
  data can time out in production
- A `where` built from an unset value, eg. `{ id: params.id }`, would read,
  update or delete every row

**Effects**:

- Each read and each Include requires `fields`, with the primary key, see
  [reads.md](spec/contract/reads.md#options)
- `create`, `createMany`, `updateOne` and `updateMany` require `fields`, with
  the primary key, see [writes.md](spec/contract/writes.md#contract)
- `findMany` and each `many` Include require a `limit`, see
  [reads.md](spec/contract/reads.md#options)
- A `where` key set to `undefined` throws, see
  [where.md](spec/contract/where.md#throws)
- `updateMany` and `deleteMany` throw on an empty `where`, see
  [writes.md](spec/contract/writes.md#throws)

### 4. 🧭 Complete and actionable errors

```text
@asd14/k/findMany: 'created_at' in the orderBy of 'todos.comments' must be 'asc' or 'desc', got 'descending'
```

Each message names the function, the part at fault, what it accepts and the
value it got, so a person or an agent can fix the call without reading k's code

An error message should hold everything a fix needs, and no value a log could
expose. A part of a read names the read too, eg. `todos.comments`. An object
shows as its keys and the type of each value, eg. `{ email: String }`.

**Why**:

- "Cannot read properties of undefined" names none of these, so the reader has
  to find the call by hand

**Effects**:

- Each message starts with `@asd14/k/<function>:`, the function the caller
  called. The ESLint rule `@asd14/throw-argument-format` checks it
- A caller tells errors apart by class, see
  [errors.md](spec/contract/errors.md#contract). The wording can change in any
  release, to name the fault better

## Install

k needs Node `^26.13.0`, knex `^3`, and Postgres or SQLite. Its tests run on
Postgres 19 and SQLite.

```sh
npm install @asd14/k knex pg
```

Install `better-sqlite3` in place of `pg` for SQLite. A first run is in
[flow.md](spec/flow.md).

## Pages

| Page                                                                          | Contains                                                             |
| :---------------------------------------------------------------------------- | :------------------------------------------------------------------- |
| [docs/spec/why.md](spec/why.md)                                               | the problem k solves, and why not another tool                       |
| [docs/spec/vocabulary.md](spec/vocabulary.md)                                 | the terms                                                            |
| [docs/spec/flow.md](spec/flow.md)                                             | one walk through every export. It owns no fact: each page below does |
| [docs/spec/contract/build-k.md](spec/contract/build-k.md)                     | `buildK`, the Models, `k.db` and `k.transaction`                     |
| [docs/spec/contract/where.md](spec/contract/where.md)                         | the filter of every read and bulk write                              |
| [docs/spec/contract/reads.md](spec/contract/reads.md)                         | `findMany`, `findOne`, `getOne`, `include`, `count` and `exists`     |
| [docs/spec/contract/writes.md](spec/contract/writes.md)                       | `create` to `deleteMany`, and Batches                                |
| [docs/spec/contract/errors.md](spec/contract/errors.md)                       | the error classes                                                    |
| [docs/spec/contract/labels.md](spec/contract/labels.md)                       | the call k puts in the `queryContext` of each query it sends         |
| [docs/spec/internals/limit-per-parent.md](spec/internals/limit-per-parent.md) | how k limits a `many` Include per parent, on each database           |
| [docs/spec/ideas/](spec/ideas/)                                               | the ideas for later, one per file                                    |
| [docs/spec/pending.md](spec/pending.md)                                       | what this version leaves out                                         |

## Non-goals (refuses)

- `OR`, `LIKE`, aggregates and joined columns in a result. Read those rows with
  `k.db`, then add their Relations with `k.include`, see
  [1. 🪶 Syntax sugar over knex](#1--syntax-sugar-over-knex)
- Schemas, migrations and seeds: knex has them
- Lazy loading, change tracking and an identity map: k returns plain rows
- A primary key of more than one column

## Assumptions

- The parent rows of one read fit in one statement: under 32,766 values on
  SQLite and 65,535 on Postgres, the most parameters each allows
- node-postgres returns a `bigint` column as a string, unless the app sets a
  type parser for it
