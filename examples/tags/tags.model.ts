import type { Model } from "@asd14/k"

type Tag = {
  slug: string
  name: string
}

// The junction of a comment and its tags
type CommentTag = {
  comment_id: number
  tag_slug: string
}

declare module "knex/types/tables.js" {
  interface Tables {
    tags: Tag
    comment_tags: CommentTag
  }
}

const tagsModel = {
  primaryKey: "slug",
} satisfies Model<"tags">

export { tagsModel }
export type { CommentTag, Tag }
