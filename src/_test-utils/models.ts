import type { Models } from "#self/types.ts"

import "./tables.ts"

const MODELS = {
  users: {
    relations: {
      todos: { many: "todos", on: ["id", "owner_id"] },
    },
  },
  todos: {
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
  },
  comments: {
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
  },
  tags: {
    primaryKey: "slug",
  },
} satisfies Models

type TestModels = typeof MODELS

export { MODELS }
export type { TestModels }
