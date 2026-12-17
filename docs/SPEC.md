---
version: 0.1.0
status: ready
stage: alpha
---

# @asd14/k project specification

> Syntax sugar + typed reads and writes over knex.

The problem k solves is in [docs/spec/why.md](spec/why.md). Its terms are in
[docs/spec/vocabulary.md](spec/vocabulary.md).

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

- [Principles](#principles)
  - [Add Relations to knex, never hide it](#add-relations-to-knex-never-hide-it)
  - [Type everything from knex's `Tables`](#type-everything-from-knexs-tables)
  - [Never let a missing filter match every row](#never-let-a-missing-filter-match-every-row)
  - [Name what failed, where, and what fits](#name-what-failed-where-and-what-fits)
- [Install](#install)
- [Pages](#pages)
- [Non-goals (refuses)](#non-goals-refuses)
- [Assumptions](#assumptions)

<!-- vim-markdown-toc -->

## Principles

### Add Relations to knex, never hide it

k should add only what knex cannot type or nest: Relations, typed results and
filters by Relation. Anything else stays a knex call.

```text
k.findMany, k.include   ──> knex ──> driver
k.db                    ──> knex ──> driver
```

**Why**:

- knex already writes the SQL of each dialect
- A reader who knows knex can read the SQL of any k call

**Effects**:

- A query k does not cover runs on `k.db`, and `k.include` adds its Relations,
  see [Non-goals](#non-goals-refuses)
- A database error reaches the caller as the driver throws it, see
  [errors.md](spec/contract/errors.md#contract)

### Type everything from knex's `Tables`

k should read each Table's Row from knex's `Tables` interface, and declare no
type of its own for a Table.

**Why**:

- One declaration per Table serves k and knex's own query builder

**Effects**:

- A Table without a Model works in every function, see
  [build-k.md](spec/contract/build-k.md#contract)
- `create` takes the insert type `Tables` declares, eg. without `id`, see
  [writes.md](spec/contract/writes.md#contract)
- The types check every column k takes against the Row: in `fields`, `where`,
  `orderBy`, a Relation's `on` and `transforms`

### Never let a missing filter match every row

A `where` should never match every row because a value is missing.

**Why**:

- A `where` built from an unset value, eg. `{ id: params.id }`, would read,
  update or delete every row

**Effects**:

- A `where` key set to `undefined` throws, see
  [where.md](spec/contract/where.md#throws)
- `updateMany` and `deleteMany` throw on an empty `where`, see
  [writes.md](spec/contract/writes.md#throws)

### Name what failed, where, and what fits

An error message should let a person or an agent fix the call without reading
k's code.

```text
@asd14/k/orderBy: 'todos.created_at' must be 'asc' or 'desc', got 'descending'
```

It names the function or option that threw, the part at fault, what that part
accepts, and the value it got. It shows an object as its keys and the type of
each value, eg. `{ email: String }`, not the values, which a log could expose.

**Why**:

- "Cannot read properties of undefined" names none of these, so the reader has
  to find the call by hand

**Effects**:

- Each message starts with `@asd14/k/<function or option>:`. The ESLint rule
  `@asd14/throw-argument-format` checks it
- A caller tells errors apart by class, see
  [errors.md](spec/contract/errors.md#contract). The wording can change in any
  release, to name the fault better

## Install

k needs Node `^26.13.0` and knex `^3`. Its tests run on Postgres 19 and SQLite.

```sh
npm install @asd14/k knex pg
```

Install `better-sqlite3` in place of `pg` for SQLite. A first run is in
[flow.md](spec/flow.md).

## Pages

| Page                                                                          | Contains                                                                 |
| :---------------------------------------------------------------------------- | :----------------------------------------------------------------------- |
| [docs/spec/why.md](spec/why.md)                                               | the problem k solves, and why not another tool                           |
| [docs/spec/vocabulary.md](spec/vocabulary.md)                                 | the terms                                                                |
| [docs/spec/flow.md](spec/flow.md)                                             | one walk through every export. It owns no fact: each page below does     |
| [docs/spec/contract/build-k.md](spec/contract/build-k.md)                     | `buildK`, the Models, `k.db` and `k.transaction`                         |
| [docs/spec/contract/where.md](spec/contract/where.md)                         | the filter of every read and bulk write                                  |
| [docs/spec/contract/reads.md](spec/contract/reads.md)                         | `findMany`, `findOne`, `getOne`, `include`, `count` and `exists`         |
| [docs/spec/contract/writes.md](spec/contract/writes.md)                       | `create` to `deleteMany`, and Batches                                    |
| [docs/spec/contract/errors.md](spec/contract/errors.md)                       | the error classes                                                        |
| [docs/spec/internals/limit-per-parent.md](spec/internals/limit-per-parent.md) | why k limits a `many` Include with a window function, not a lateral join |
| [docs/spec/ideas/](spec/ideas/)                                               | the ideas for later, one per file                                        |
| [docs/spec/pending.md](spec/pending.md)                                       | what this version leaves out                                             |

## Non-goals (refuses)

- `OR`, `LIKE`, aggregates and joined columns in a result. Read those rows with
  `k.db`, then add their Relations with `k.include`, see
  [Add Relations to knex, never hide it](#add-relations-to-knex-never-hide-it)
- Schemas, migrations and seeds: knex has them
- Lazy loading, change tracking and an identity map: k returns plain rows
- A primary key of more than one column
- A lateral join for the `limit` of a `many` Include: k sends a window function,
  which costs less when the Include's `where` keeps few rows, see
  [limit-per-parent.md](spec/internals/limit-per-parent.md)

## Assumptions

- The parent rows of one read fit in one `WHERE IN`: under 32,766 values on
  SQLite and 65,535 on Postgres, the most parameters each allows per statement
- node-postgres returns a `bigint` column as a string, unless the app sets a
  type parser for it
