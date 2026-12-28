import type { Model } from "@asd14/k"
import type { Knex } from "knex"

//
// Tag TS types, the same as the DB shape
//

type Tag = {
  slug: string
  name: string
}

// The junction of a comment and its tags
type CommentTag = {
  id: number
  comment_id: number
  tag_slug: string
}

//
// Knex Table registration, now both `k` and `knex` see the same types
//

type CommentTagInsert = Omit<CommentTag, "id">

declare module "knex/types/tables.js" {
  interface Tables {
    tags: Tag
    comment_tags: Knex.CompositeTableType<CommentTag, CommentTagInsert>
  }
}

//
// K's relational syntax sugar
//

const tagsModel = {
  table: "tags",
  primaryKey: "slug",
} satisfies Model<"tags">

export { tagsModel }
export type { CommentTag, Tag }
