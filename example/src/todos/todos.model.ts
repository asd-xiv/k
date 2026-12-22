import type { Model } from "@asd14/k"
import type { Knex } from "knex"

//
// Todo TS type, the same as the DB shape
//

const TODO_STATUSES = ["open", "done"] as const
type TodoStatus = (typeof TODO_STATUSES)[number]

type Todo = {
  id: number
  owner_id: number
  title: string
  status: TodoStatus
  created_at: string
  meta: { labels: string[] } | null
}

//
// Knex Table registration, now both `k` and `knex` see the same types
//

type TodoInsert = Omit<Todo, "id">

declare module "knex/types/tables.js" {
  interface Tables {
    todos: Knex.CompositeTableType<Todo, TodoInsert>
  }
}

//
// K's relational syntax sugar
//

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
  relations: {
    owner: { one: "users", on: ["owner_id", "id"] },
    comments: { many: "comments", on: ["id", "todo_id"] },
  },
} satisfies Model<"todos">

export { TODO_STATUSES, todosModel }
export type { Todo, TodoStatus }
