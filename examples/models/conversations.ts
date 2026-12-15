import type { Knex } from "knex"

import type { ConversationParticipant } from "./conversation-participants.ts"
import type { Message } from "./messages.ts"
import type { User } from "./users.ts"
import type { Model } from "../../src/types.ts"

// ─── Entity type ────────────────────────────────────────────────────

type Conversation = {
  id: string
  title: string
  created_at: string
  updated_at: string
}

// ─── Model ──────────────────────────────────────────────────────────

const conversationsModel: Model<
  Conversation,
  Record<never, never>,
  { participants: [User, ConversationParticipant]; messages: Message }
> = {
  table: "conversations",
  fields: ["id", "title", "created_at", "updated_at"],
  hasMany: {
    participants: {
      table: "users",
      via: "conversation_participants",
      path: ["id", "conversation_id", "user_id", "id"],
    },
    messages: {
      table: "messages",
      path: ["id", "conversation_id"],
    },
  },
}

// ─── Knex table augmentation ────────────────────────────────────────

type ConversationInsert = Omit<Conversation, "created_at" | "updated_at">
type ConversationUpdate = Partial<Omit<Conversation, "id" | "created_at">>

declare module "knex/types/tables.js" {
  interface Tables {
    conversations: Knex.CompositeTableType<
      Conversation,
      ConversationInsert,
      ConversationUpdate
    >
  }
}

export { conversationsModel }
export type { Conversation, ConversationInsert, ConversationUpdate }
