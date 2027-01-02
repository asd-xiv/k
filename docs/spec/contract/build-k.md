# `buildK({ db, models })`

## Contract

`buildK` binds every function to a knex instance and the Models, and returns
`k`.

| Option   | Takes                                                                                                                    |
| :------- | :----------------------------------------------------------------------------------------------------------------------- |
| `db`     | a knex instance of the `pg` or `better-sqlite3` client                                                                   |
| `models` | an array of Models, one per table. A table without Relations, Transforms or a primary key other than `id` needs no Model |

- The knex config of `db` can rename columns, eg. `todo_id` to `todoId`, with
  `wrapIdentifier` and `postProcessResponse`
  - Use the renamed columns in the Models, eg. `todoId`

| Member of `k`                                                                | Is                                                                     |
| :--------------------------------------------------------------------------- | :--------------------------------------------------------------------- |
| `findMany`, `findOne`, `getOne`, `include`, `count`, `exists`                | see [reads.md](reads.md)                                               |
| `create`, `createMany`, `updateOne`, `updateMany`, `deleteOne`, `deleteMany` | see [writes.md](writes.md)                                             |
| `transaction(callback, options)`                                             | see [`k.transaction`](#ktransactioncallback-options)                   |
| `db`                                                                         | the knex instance, or the transaction's `trx` inside a `k.transaction` |

## Models

```ts
declare module "knex/types/tables.js" {
  interface Tables {
    todos: Todo
    comments: Comment
    comment_tags: CommentTag
    tags: Tag
  }
}

const todosModel = {
  table: "todos",
  transforms: dialect => ({
    meta:
      dialect === "sqlite3"
        ? { write: JSON.stringify, read: JSON.parse }
        : { write: JSON.stringify },
  }),
} satisfies Model<"todos">

const commentsModel = {
  table: "comments",
  relations: {
    author: { one: "users", on: ["author_id", "id"] },
    replies: { many: "comments", on: ["id", "parent_id"] },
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

const k = buildK({ db, models: [todosModel, commentsModel, tagsModel] })
```

| Field        | Means                                                                                                                           | Default  |
| :----------- | :------------------------------------------------------------------------------------------------------------------------------ | :------- |
| `table`      | the name of the table in knex's `Tables`                                                                                        | required |
| `primaryKey` | the column that identifies a row. Each `fields` must name it, and `updateOne`, `deleteOne` and a batched write find a row by it | `"id"`   |
| `transforms` | the Transform of each column, by the dialect                                                                                    | -        |
| `relations`  | the Relations of the table, by name                                                                                             | -        |

- k returns rows only from a table whose primary key is one column
- A junction table needs no primary key when k only joins through it, in `via`

### Relations

| Shape                                                                         | A read adds                                          |
| :---------------------------------------------------------------------------- | :--------------------------------------------------- |
| `{ one: table, on: [column, column] }`                                        | the related row, or `null`                           |
| `{ many: table, on: [column, column] }`                                       | an array of related rows                             |
| `{ many: table, via: { table, on: [column, column] }, on: [column, column] }` | an array of related rows, through the junction table |

- `on` names a column of this table, then a column of the related table
- `via.on` names the junction table's column that points to this table, then the
  one that points to the related table
- A Relation names the related table by string, so Models never import each
  other
- The types reject a Relation named after a column of its table

### Transforms

`transforms: dialect => ({ [column]: { write?, read? } })`. `buildK` calls it
with `"postgresql"` for `pg` or `"sqlite3"` for `better-sqlite3`, and each
`k.transaction` calls it again.

- `write` runs on the `data` of each write, never on a `where`
- `read` runs on each row k reads or returns
- Neither function runs on `null` or `undefined`, so a nullable column stays SQL
  `NULL`

## `k.transaction(callback, options)`

```ts
const todo = await k.transaction(async trx => {
  const created = await trx.create("todos", { data: todoData, fields: ["id"] })
  await trx.create("comments", {
    data: { ...commentData, todo_id: created.id },
    fields: ["id"],
  })
  return created
})
```

- Only `k.transaction` starts a transaction. A write on `k` is saved as soon as
  its statement runs
- `callback` receives a `k` bound to the transaction
- The transaction commits when `callback` resolves, and returns its value
- It rolls back when `callback` throws, and rethrows the error
- A `trx.transaction` inside the callback runs in a savepoint: a throw undoes
  only its own writes
- On Postgres, when `callback` catches a failed query and resolves, k throws a
  `KError`, with the query's error as its `cause`
- On SQLite, `options.behavior` begins the transaction with `BEGIN DEFERRED`,
  `BEGIN IMMEDIATE` or `BEGIN EXCLUSIVE`, for `"deferred"`, `"immediate"` or
  `"exclusive"`, eg. `"immediate"` takes the write lock before the first read,
  so a second writer waits for the busy timeout
  - Without it, the transaction begins as knex begins it, with `BEGIN`
  - When the `BEGIN` of a `behavior` fails, eg. past the busy timeout, k rejects
    with its error, eg. `SQLITE_BUSY`, and never calls `callback`
  - k rejects with a `KValidationError` a `behavior` that is none of the three,
    a `behavior` on Postgres, and a `behavior` on a `trx.transaction`, which
    runs in a savepoint

## Throws

| Given                                                                                      | Throws             |
| :----------------------------------------------------------------------------------------- | :----------------- |
| a `db` that is not a knex instance, or whose dialect is neither `postgresql` nor `sqlite3` | `KValidationError` |
| `models` that is not an array, or two Models of one `table`                                | `KValidationError` |
| a Model that is not an object with a string `table`, or a `primaryKey` not a string        | `KValidationError` |
| a Relation of none of the 3 [shapes](#relations)                                           | `KValidationError` |
| a Relation with the name of a Link column of its table                                     | `KValidationError` |
| `transforms` that does not return an object of `{ read, write }`                           | `KValidationError` |
