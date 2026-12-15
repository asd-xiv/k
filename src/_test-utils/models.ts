import type { Model } from "../types.ts"

type Category = {
  id: string
  name: string
  parent_id: string | null
}

type User = {
  id: string
  name: string
  email: string
  role: string
}

type ConversationParticipant = {
  id: string
  conversation_id: string
  user_id: string
  role: string
}

type Conversation = {
  id: string
  title: string
  created_at: string
}

type Message = {
  id: string
  conversation_id: string
  user_id: string
  content: string
  created_at: string
}

// ── Model definitions ──────────────────────────────────────────────────────
//
// Using `: Model<T, HasOne, HasMany>` annotation (not `satisfies`) so TypeScript
// retains the generic parameters — needed for `ModelDBShape<M>` to resolve the
// entity type correctly in `findOne`/`findMany` return types.

const categoriesModel: Model<Category, { parent: Category }> = {
  table: "categories",
  fields: ["id", "name", "parent_id"],
  hasOne: {
    parent: {
      table: "categories",
      path: ["parent_id", "id"],
    },
  },
}

const usersModel: Model<User, never, { messages: Message }> = {
  table: "users",
  fields: ["id", "name", "email", "role"],
  hasMany: {
    messages: {
      table: "messages",
      path: ["id", "user_id"],
    },
  },
}

const conversationParticipantsModel: Model<ConversationParticipant> = {
  table: "conversation_participants",
  fields: ["id", "conversation_id", "user_id", "role"],
}

const conversationsModel: Model<
  Conversation,
  never,
  { participants: [User, ConversationParticipant]; messages: Message }
> = {
  table: "conversations",
  fields: ["id", "title", "created_at"],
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

const messagesModel: Model<
  Message,
  { user: User; conversation: Conversation }
> = {
  table: "messages",
  fields: ["id", "conversation_id", "user_id", "content", "created_at"],
  hasOne: {
    user: {
      table: "users",
      path: ["user_id", "id"],
    },
    conversation: {
      table: "conversations",
      path: ["conversation_id", "id"],
    },
  },
}

export {
  categoriesModel,
  usersModel,
  conversationParticipantsModel,
  conversationsModel,
  messagesModel,
}
export type { Category, User, Conversation, ConversationParticipant, Message }
