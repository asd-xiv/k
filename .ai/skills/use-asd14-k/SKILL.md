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

<!-- sh41: copied from the features at the top of README.md. Update both
together -->

- A nested typed read in one declarative call. It runs on Postgres and SQLite,
  without raw SQL
- Relations as plain objects. Each relation names the related table: `one`,
  `many`, or `many` through a junction table. No classes, no decorators
- knex underneath. `k.db` is your knex instance, and `k.include` adds relations
  to the rows of any knex query

## TL;DR

- Add k, knex and a driver. k needs Node 26.13 or later and knex 3:\
  `npm install @asd14/k knex pg`
- Install `better-sqlite3` in place of `pg` for SQLite:\
  `npm install @asd14/k knex better-sqlite3`
- Import `buildK` and the error classes from the package:\
  `import { buildK, KNotFoundError } from "@asd14/k"`
- Import the types of a model and of every model:\
  `import type { Model, Models } from "@asd14/k"`
- Declare the row of each table in knex's `Tables`, with
  `import type { Knex } from "knex"`. The database sets `id`, so an insert may
  leave it out:\
  `declare module "knex/types/tables.js" { interface Tables { todos: Knex.CompositeTableType<Todo, Omit<Todo, "id">> } }`
- Name the relations of a table in its model. `on` names the column of the
  table, then the column of the related table:\
  `todos: { relations: { comments: { many: "comments", on: ["id", "todo_id"] } } }`
- Declare a `one` relation. A read returns its row, or `null`:\
  `owner: { one: "users", on: ["owner_id", "id"] }`
- Relate through a junction table. `via.on` names the column of the junction
  table that points to this table, then the one that points to the related
  table:\
  `tags: { many: "tags", via: { table: "comment_tags", on: ["comment_id", "tag_slug"] }, on: ["id", "slug"] }`
- Check the models against `Tables`, without widening their types:\
  `const models = { todos: { relations } } satisfies Models`
- Build k from knex and every model:\
  `const k = buildK({ db: knex(KNEX_CONFIG), models })`
- Type a function that takes k:\
  `type AppK = typeof k`
- Read rows with their relations. Each read and each include requires `fields`.
  `findMany` and each `many` include require a `limit`:\
  `k.findMany("todos", { fields: ["id", "title"], limit: 10, include: { owner: { fields: ["name"] } } })`
- Read up to 3 comments per todo, not 3 in all:\
  `include: { comments: { fields: ["body"], orderBy: { created_at: "desc" }, limit: 3 } }`
- Sort by each key, in order, then skip rows:\
  `orderBy: { created_at: "desc", id: "asc" }, offset: 20`
- Read every row:\
  `limit: Infinity`
- Filter by columns. A row must match every key:\
  `where: { todo_id: [1, 4], parent_id: { not: null }, created_at: { gte: "2026-01-04" } }`
- Filter by a `many` relation with `some` or `none`, and a `where` of the
  related table, to any depth:\
  `where: { comments: { some: { author: { name: "Linus" } } } }`
- Filter by a `one` relation with a `where` of its row, or `null` for no row:\
  `where: { owner: { name: "Grace" } }`
- Read the first row, or `undefined`. `getOne` takes the same options, and
  throws a `KNotFoundError` in place of `undefined`:\
  `k.findOne("todos", { fields: ["title"], where: { owner_id: 3 } })`
- Insert a row with `create`, or many with `createMany`, and get them back as
  the database stored them:\
  `k.createMany("users", { data: [{ name: "Alan", email: "alan@example.com" }] })`
- Update or delete one row by its primary key. `updateOne` and `deleteOne` throw
  a `KNotFoundError` when no row has it:\
  `k.updateOne("todos", { where: { id: 2 }, data: { status: "open" } })`
- Update or delete the rows that match. `deleteMany` returns their count:\
  `k.deleteMany("comments", { where: { author: { name: "Linus" } } })`
- Count the rows that match:\
  `k.count("comments", { where: { status: "pending" } })`
- Check that a row matches:\
  `k.exists("todos", { where: { status: "done" } })`
- Write in a transaction. The callback gets a `k` bound to it. It commits when
  the callback resolves, and rolls back when it throws:\
  `await k.transaction(async trx => trx.create("todos", { data }))`
- Add relations to `rows` that a knex query read, eg.
  `k.db("todos").select("id").where("title", "like", "%bug%")`. The rows need
  the column each relation starts at:\
  `k.include("todos", rows, { comments: { fields: ["body"], limit: 1 } })`
- Store JSON in a column. node-postgres parses the `jsonb` it reads, but writes
  an array as a Postgres array, which `jsonb` rejects. SQLite returns text:\
  `transforms: dialect => ({ meta: dialect === "postgresql" ? { write: JSON.stringify } : { write: JSON.stringify, read: JSON.parse } })`
- Split a write into batches. All of them run in one transaction:\
  `k.updateMany("todos", { where: { status: "open" }, data: { status: "done" }, batchSize: 500 })`
- Run each batch in a transaction of its own, so a failed batch undoes only
  itself and the next one runs. Rethrow to stop:\
  `onBatchError: (error, ids) => { log(error, ids) }`
- Find rows by a primary key other than `id`:\
  `tags: { primaryKey: "slug" }`
- Catch any error k throws by its class. `KError` is the parent of
  `KNotFoundError` and `KValidationError`:\
  `if (!(error instanceof KNotFoundError)) throw error`
- Read an error's message for the part at fault, what it accepts and what it
  got:\
  `@asd14/k/orderBy: 'todos.created_at' must be 'asc' or 'desc', got 'descending'`
- Close knex's connections, so a script can exit:\
  `await k.db.destroy()`

## Conventions

- Never set a `where` key to `undefined`, eg. from an unset parameter: it throws
  a `KValidationError`. Leave the key out, or pass `null`
- Never name a relation after a column of its table
- Keep the `Tables` entry and the model of each table in the folder of the
  feature that owns it, eg. `comments/comments.model.ts`, typed with
  `satisfies Model<"comments">`
  - Build k once, from every model, eg. in `db.ts`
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
