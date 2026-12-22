import type { Model } from "@asd14/k"
import type { Knex } from "knex"

//
// Comment TS type, the same as the DB shape
//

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

//
// Knex Table registration, now both `k` and `knex` see the same types
//

type CommentInsert = Omit<Comment, "id">

declare module "knex/types/tables.js" {
  interface Tables {
    comments: Knex.CompositeTableType<Comment, CommentInsert>
  }
}

//
// K's relational syntax sugar
//

const commentsModel = {
  table: "comments",
  relations: {
    author: { one: "users", on: ["author_id", "id"] },
    parent: { one: "comments", on: ["parent_id", "id"] },
    replies: { many: "comments", on: ["id", "parent_id"] },
    tags: {
      many: "tags",
      via: { table: "comment_tags", on: ["comment_id", "tag_slug"] },
      on: ["id", "slug"],
    },
  },
} satisfies Model<"comments">

export { COMMENT_STATUSES, commentsModel }
export type { Comment, CommentStatus }
