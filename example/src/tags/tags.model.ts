import type { Model } from "@asd14/k"

//
// Tag TS types, the same as the DB shape
//

type Tag = {
  slug: string
  name: string
}

// The junction of a comment and its tags
type CommentTag = {
  comment_id: number
  tag_slug: string
}

//
// Knex Table registration, now both `k` and `knex` see the same types
//

declare module "knex/types/tables.js" {
  interface Tables {
    tags: Tag
    comment_tags: CommentTag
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
