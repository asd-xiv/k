import type { Knex } from "knex"
import { expect, test, describe } from "tstyche"
import { buildK } from "../build-k.ts"
import type { User, Message, Conversation } from "#test-utils/models.ts"
import {
  usersModel,
  messagesModel,
  conversationsModel,
} from "#test-utils/models.ts"

const k = buildK({ db: {} as unknown as Knex })

describe("findMany - no includes", () => {
  test("given [fields only] should [return Pick array of model fields]", async () => {
    const users = await k.findMany(usersModel, {
      fields: ["id", "name"],
    })

    expect(users).type.toBe<Pick<User, "id" | "name">[]>()
  })

  test("given [where + orderBy] should [not affect return type]", async () => {
    const users = await k.findMany(usersModel, {
      fields: ["id", "name", "email"],
      where: { role: "admin" },
      orderBy: ["name", "asc"],
    })

    expect(users).type.toBe<Pick<User, "id" | "name" | "email">[]>()
  })
})

describe("findMany - hasOne", () => {
  test("given [N:1 belongsTo include, field array] should [nest as single object]", async () => {
    const messages = await k.findMany(messagesModel, {
      fields: ["id", "content"],
      includes: { user: ["name", "email"] },
    })

    expect(messages).type.toBe<
      (Pick<Message, "id" | "content"> & {
        user: Pick<User, "name" | "email">
      })[]
    >()
  })

  test("given [N:1 belongsTo include, QueryInclude] should [nest as single object]", async () => {
    const messages = await k.findMany(messagesModel, {
      fields: ["id", "content"],
      includes: {
        user: { fields: ["name"], where: { role: "admin" } },
      },
    })

    expect(messages).type.toBe<
      (Pick<Message, "id" | "content"> & {
        user: Pick<User, "name">
      })[]
    >()
  })
})

describe("findMany - hasMany", () => {
  test("given [1:N hasMany include, field array] should [nest as array]", async () => {
    const users = await k.findMany(usersModel, {
      fields: ["id", "name"],
      includes: { messages: ["id", "content"] },
    })

    expect(users).type.toBe<
      (Pick<User, "id" | "name"> & {
        messages: Pick<Message, "id" | "content">[]
      })[]
    >()
  })

  test("given [1:N hasMany include, QueryInclude with orderBy] should [nest as array]", async () => {
    const users = await k.findMany(usersModel, {
      fields: ["id", "name"],
      includes: {
        messages: {
          fields: ["id", "content"],
          orderBy: ["created_at", "desc"],
        },
      },
    })

    expect(users).type.toBe<
      (Pick<User, "id" | "name"> & {
        messages: Pick<Message, "id" | "content">[]
      })[]
    >()
  })
})

describe("findMany - hasMany via junction", () => {
  test("given [M:N include, field array] should [nest as array]", async () => {
    const conversations = await k.findMany(conversationsModel, {
      fields: ["id", "title"],
      includes: { participants: ["name"] },
    })

    expect(conversations).type.toBe<
      (Pick<Conversation, "id" | "title"> & {
        participants: Pick<User, "name">[]
      })[]
    >()
  })
})

describe("findMany - hasOne + hasMany", () => {
  test("given [multiple includes, mixed cardinality] should [return all nested]", async () => {
    const conversations = await k.findMany(conversationsModel, {
      fields: ["id", "title"],
      includes: {
        participants: ["name"],
        messages: {
          fields: ["id", "created_at"],
          orderBy: ["created_at", "desc"],
          limit: 5,
        },
      },
    })

    expect(conversations).type.toBe<
      (Pick<Conversation, "id" | "title"> & {
        participants: Pick<User, "name">[]
        messages: Pick<Message, "id" | "created_at">[]
      })[]
    >()
  })
})
