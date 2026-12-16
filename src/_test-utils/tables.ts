import type { Knex } from "knex"

type User = {
  id: number
  name: string
  email: string
}

type TodoMeta = {
  labels: string[]
}

type Todo = {
  id: number
  owner_id: number
  title: string
  status: "open" | "done"
  created_at: string
  meta: TodoMeta | null
}

type Comment = {
  id: number
  todo_id: number
  author_id: number
  parent_id: number | null
  body: string
  status: "approved" | "pending"
  created_at: string
}

// A primary key other than `id`
type Tag = {
  slug: string
  name: string
}

type CommentTag = {
  comment_id: number
  tag_slug: string
}

// The database generates the ids
type Insertable<T extends { id: number }> = Omit<T, "id"> & { id?: number }

declare module "knex/types/tables.js" {
  interface Tables {
    users: Knex.CompositeTableType<
      User,
      Insertable<User>,
      Partial<Insertable<User>>
    >
    todos: Knex.CompositeTableType<
      Todo,
      Insertable<Todo>,
      Partial<Insertable<Todo>>
    >
    comments: Knex.CompositeTableType<
      Comment,
      Insertable<Comment>,
      Partial<Insertable<Comment>>
    >
    tags: Tag
    comment_tags: CommentTag
  }
}

export type { Comment, CommentTag, Tag, Todo, TodoMeta, User }
