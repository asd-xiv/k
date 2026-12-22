import type { Model } from "@asd14/k"
import type { Knex } from "knex"

const COMMENT_STATUSES = ["approved", "pending"] as const
type CommentStatus = (typeof COMMENT_STATUSES)[number]

type Comment = {
  id: number
  todo_id: number
  author_id: number
  parent_id: number | null
  body: string
  status: CommentStatus
  created_at: string
}

// The database sets `id`, so an insert may leave it out
type NewComment = Omit<Comment, "id">

declare module "knex/types/tables.js" {
  interface Tables {
    comments: Knex.CompositeTableType<Comment, NewComment>
  }
}

const commentsModel = {
  relations: {
    author: { one: "users", on: ["author_id", "id"] },
    replies: { many: "comments", on: ["id", "parent_id"] },
  },
} satisfies Model<"comments">

export { COMMENT_STATUSES, commentsModel }
export type { Comment, CommentStatus, NewComment }
