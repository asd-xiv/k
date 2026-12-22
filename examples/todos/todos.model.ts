import type { Model } from "@asd14/k"
import type { Knex } from "knex"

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

// The database sets `id`, so an insert may leave it out
type NewTodo = Omit<Todo, "id">

declare module "knex/types/tables.js" {
  interface Tables {
    todos: Knex.CompositeTableType<Todo, NewTodo>
  }
}

const todosModel = {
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
export type { NewTodo, Todo, TodoStatus }
