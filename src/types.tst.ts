import { expect, test, describe } from "tstyche"

import type { Model } from "./types.js"

type User = {
  id: string
  name: string
  email: string
  role: string
}

type Message = {
  id: string
  conversation_id: string
  user_id: string
  content: string
  created_at: string
}

type Conversation = {
  id: string
  title: string
  created_at: string
}

type ConversationParticipant = {
  id: string
  conversation_id: string
  user_id: string
  role: string
}

describe("Model fields", () => {
  test("rejects unknown field names", () => {
    expect({
      table: "users",
      fields: ["id", "name", "nonexistent"],
    } satisfies Model<User>).type.toRaiseError(
      /is not assignable to type 'keyof User'/
    )
  })
})

describe("Model hasOne", () => {
  test("rejects unknown source key", () => {
    expect({
      table: "messages",
      fields: ["id", "user_id", "content", "conversation_id", "created_at"],
      hasOne: {
        author: { table: "users", path: ["nonexistent", "id"] },
      },
    } satisfies Model<Message, { author: User }>).type.toRaiseError(
      /not assignable to type 'keyof Message'/
    )
  })

  test("rejects unknown target key", () => {
    expect({
      table: "messages",
      fields: ["id", "user_id", "content", "conversation_id", "created_at"],
      hasOne: {
        author: { table: "users", path: ["user_id", "nonexistent"] },
      },
    } satisfies Model<Message, { author: User }>).type.toRaiseError(
      /not assignable to type 'keyof User'/
    )
  })
})

describe("Model hasMany (1:N direct FK)", () => {
  test("rejects unknown source key", () => {
    expect({
      table: "users",
      fields: ["id", "name", "email", "role"],
      hasMany: {
        messages: { table: "messages", path: ["nonexistent", "user_id"] },
      },
    } satisfies Model<User, never, { messages: Message }>).type.toRaiseError(
      /not assignable to type 'keyof User'/
    )
  })

  test("rejects unknown target key", () => {
    expect({
      table: "users",
      fields: ["id", "name", "email", "role"],
      hasMany: {
        messages: { table: "messages", path: ["id", "nonexistent"] },
      },
    } satisfies Model<User, never, { messages: Message }>).type.toRaiseError(
      /not assignable to type 'keyof Message'/
    )
  })
})

describe("Model hasMany (M:N via junction)", () => {
  test("rejects unknown source key", () => {
    expect({
      table: "conversations",
      fields: ["id", "title", "created_at"],
      hasMany: {
        participants: {
          table: "users",
          via: "conversation_participants",
          path: ["nonexistent", "conversation_id", "user_id", "id"],
        },
      },
    } satisfies Model<
      Conversation,
      never,
      { participants: [User, ConversationParticipant] }
    >).type.toRaiseError(/not assignable to type 'keyof Conversation'/)
  })

  test("rejects unknown junction key", () => {
    expect({
      table: "conversations",
      fields: ["id", "title", "created_at"],
      hasMany: {
        participants: {
          table: "users",
          via: "conversation_participants",
          path: ["id", "nonexistent", "user_id", "id"],
        },
      },
    } satisfies Model<
      Conversation,
      never,
      { participants: [User, ConversationParticipant] }
    >).type.toRaiseError(
      /not assignable to type 'keyof ConversationParticipant'/
    )
  })

  test("rejects unknown target key", () => {
    expect({
      table: "conversations",
      fields: ["id", "title", "created_at"],
      hasMany: {
        participants: {
          table: "users",
          via: "conversation_participants",
          path: ["id", "conversation_id", "user_id", "nonexistent"],
        },
      },
    } satisfies Model<
      Conversation,
      never,
      { participants: [User, ConversationParticipant] }
    >).type.toRaiseError(/not assignable to type 'keyof User'/)
  })
})
