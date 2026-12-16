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
