import type { Knex } from "knex"

import type { Conversation } from "./conversations.ts"
import type { User } from "./users.ts"
import type { Model } from "../../src/types.ts"

// ─── Entity type ────────────────────────────────────────────────────

type Message = {
  id: string
  content: string
  user_id: string
  conversation_id: string
  created_at: string
  updated_at: string
}

// ─── Model ──────────────────────────────────────────────────────────

const messagesModel: Model<
  Message,
  { author: User; conversation: Conversation },
  Record<never, never>
> = {
  table: "messages",
  fields: [
    "id",
    "content",
    "user_id",
    "conversation_id",
    "created_at",
    "updated_at",
  ],
  hasOne: {
    author: { table: "users", path: ["user_id", "id"] },
    conversation: { table: "conversations", path: ["conversation_id", "id"] },
  },
}

// ─── Knex table augmentation ────────────────────────────────────────

type MessageInsert = Omit<Message, "id" | "created_at" | "updated_at">
type MessageUpdate = Partial<Omit<Message, "id" | "created_at">>

declare module "knex/types/tables.js" {
  interface Tables {
    messages: Knex.CompositeTableType<Message, MessageInsert, MessageUpdate>
  }
}

export { messagesModel }
export type { Message }
