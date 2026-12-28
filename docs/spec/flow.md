# Usage Flow

```ts
import knex from "knex"
import type { Knex } from "knex"
import { buildK } from "@asd14/k"
import type { Model } from "@asd14/k"

type User = { id: number; name: string }
type Todo = { id: number; owner_id: number; title: string; status: "open" | "done" }
type Comment = { id: number; todo_id: number; author_id: number; body: string }

declare module "knex/types/tables.js" {
  interface Tables {
    users: Knex.CompositeTableType<User, Omit<User, "id">>
    todos: Knex.CompositeTableType<Todo, Omit<Todo, "id">>
    comments: Knex.CompositeTableType<Comment, Omit<Comment, "id">>
  }
}

const todosModel = {
  table: "todos",
  relations: {
    owner: { one: "users", on: ["owner_id", "id"] },
    comments: { many: "comments", on: ["id", "todo_id"] },
  },
} satisfies Model<"todos">

const commentsModel = {
  table: "comments",
  relations: { author: { one: "users", on: ["author_id", "id"] } },
} satisfies Model<"comments">

const db = knex({ client: "pg", connection: process.env.DATABASE_URL })
const k = buildK({ db, models: [todosModel, commentsModel] })

await k.findMany("todos", { fields: ["id"], limit: 10 })
// => []

const ada = await k.create("users", { data: { name: "Ada" }, fields: ["id"] })
// => { id: 1 }

await k.create("todos", {
  data: { owner_id: ada.id, title: "Ship k", status: "open" },
  fields: ["id", "title"],
})
// => { id: 1, title: "Ship k" }

await k.createMany("comments", {
  data: [
    { todo_id: 1, author_id: 1, body: "On it" },
    { todo_id: 1, author_id: 1, body: "Done" },
  ],
  fields: ["id"],
  batch: { size: 100 },
})
// => [{ id: 1 }, { id: 2 }]

await k.findMany("todos", {
  fields: ["id", "title"],
  where: { comments: { some: { author: { name: "Ada" } } } },
  limit: 10,
  include: {
    owner: { fields: ["id", "name"] },
    comments: { fields: ["id", "body"], orderBy: { id: "desc" }, limit: 1 },
  },
})
// => [
//   {
//     id: 1,
//     title: "Ship k",
//     owner: { id: 1, name: "Ada" },
//     comments: [{ id: 2, body: "Done" }],
//   },
// ]

await k.findOne("todos", { fields: ["id"], where: { id: 7 } })
// => undefined

await k.getOne("todos", { fields: ["id"], where: { id: 7 } })
// throws KNotFoundError: @asd14/k/getOne: no 'todos' row matches the where
// { id: Number }

const rows = await k.db("todos").select("id").where("title", "like", "Ship%")
await k.include("todos", {
  rows,
  include: { comments: { fields: ["id", "body"], orderBy: { id: "asc" }, limit: 5 } },
})
// => [{ id: 1, comments: [{ id: 1, body: "On it" }, { id: 2, body: "Done" }] }]

await k.count("comments", { where: { todo_id: 1 } })
// => 2

await k.exists("todos", { where: { comments: { none: {} } } })
// => false

await k.transaction(async trx => {
  await trx.updateOne("todos", {
    where: { id: 1 },
    data: { status: "done" },
    fields: ["id"],
  })
  throw new Error("Cancel")
})
// rejects with Error: Cancel. Todo 1 stays "open"

await k.updateOne("todos", {
  where: { id: 1 },
  data: { status: "done" },
  fields: ["id", "status"],
})
// => { id: 1, status: "done" }

await k.updateMany("comments", {
  where: { todo_id: 1 },
  data: { body: "Edited" },
  fields: ["id", "body"],
})
// => [
//   { id: 1, body: "Edited" },
//   { id: 2, body: "Edited" },
// ]

await k.deleteMany("comments", { where: {} })
// throws KValidationError: @asd14/k/deleteMany: the where of 'comments' is
// empty, which would match every row

await k.deleteMany("comments", { where: { todo_id: 1 } })
// => 2

await k.deleteOne("todos", { where: { id: 1 } })
// => undefined
```
