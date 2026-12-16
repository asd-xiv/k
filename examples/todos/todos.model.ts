import type { Model } from "@asd14/k"
import type { Knex } from "knex"

type Todo = {
  id: number
  owner_id: number
  title: string
  status: "open" | "done"
  created_at: string
  meta: { labels: string[] } | null
}

// The database sets `id`, so an insert may leave it out
declare module "knex/types/tables.js" {
  interface Tables {
    todos: Knex.CompositeTableType<Todo, Omit<Todo, "id">>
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

export { todosModel }
export type { Todo }
