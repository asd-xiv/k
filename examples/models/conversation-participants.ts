import type { Knex } from "knex"
import type { Model } from "../../src/types.js"

// ─── Entity type ────────────────────────────────────────────────────

type ConversationParticipant = {
  id: string
  conversation_id: string
  user_id: string
  joined_at: string
  created_at: string
  updated_at: string
}

// ─── Model (junction table — no relations of its own) ───────────────

const conversationParticipantsModel = {
  table: "conversation_participants",
  fields: [
    "id",
    "conversation_id",
    "user_id",
    "joined_at",
    "created_at",
    "updated_at",
  ],
} satisfies Model<ConversationParticipant>

// ─── Knex table augmentation ────────────────────────────────────────

type ConversationParticipantInsert = Omit<
  ConversationParticipant,
  "joined_at" | "created_at" | "updated_at"
>
type ConversationParticipantUpdate = Partial<
  Omit<ConversationParticipant, "id" | "created_at">
>

declare module "knex/types/tables.js" {
  interface Tables {
    conversation_participants: Knex.CompositeTableType<
      ConversationParticipant,
      ConversationParticipantInsert,
      ConversationParticipantUpdate
    >
  }
}

export { conversationParticipantsModel }
export type {
  ConversationParticipant,
  ConversationParticipantInsert,
  ConversationParticipantUpdate,
}
