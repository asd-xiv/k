import {
  usersModel,
  messagesModel,
  conversationsModel,
} from "@test-utils/models.js"
import type { User, Message, Conversation } from "@test-utils/models.js"
import type { Knex } from "knex"
import { expect, test, describe } from "tstyche"
import { buildK } from "../build-k.js"

const k = buildK({ db: {} as unknown as Knex })

describe("getOne - no includes", () => {
  test("given [fields only] should [return Pick of model fields — no undefined]", async () => {
    const user = await k.getOne(usersModel, {
      fields: ["id", "name"],
    })

    expect(user).type.toBe<Pick<User, "id" | "name">>()
  })
})

describe("getOne - hasOne", () => {
  test("given [N:1 belongsTo include, field array] should [nest as single object]", async () => {
    const message = await k.getOne(messagesModel, {
      fields: ["id", "content"],
      includes: { user: ["name", "email"] },
    })

    expect(message).type.toBe<
      Pick<Message, "id" | "content"> & {
        user: Pick<User, "name" | "email">
      }
    >()
  })

  test("given [N:1 belongsTo include, QueryInclude] should [nest as single object]", async () => {
    const message = await k.getOne(messagesModel, {
      fields: ["id", "content"],
      includes: {
        user: { fields: ["name"], where: { role: "admin" } },
      },
    })

    expect(message).type.toBe<
      Pick<Message, "id" | "content"> & {
        user: Pick<User, "name">
      }
    >()
  })
})

describe("getOne - hasMany", () => {
  test("given [1:N hasMany include, field array] should [nest as array]", async () => {
    const user = await k.getOne(usersModel, {
      fields: ["id", "name"],
      includes: { messages: ["id", "content"] },
    })

    expect(user).type.toBe<
      Pick<User, "id" | "name"> & {
        messages: Pick<Message, "id" | "content">[]
      }
    >()
  })

  test("given [1:N hasMany include, QueryInclude with orderBy] should [nest as array]", async () => {
    const user = await k.getOne(usersModel, {
      fields: ["id", "name"],
      includes: {
        messages: {
          fields: ["id", "content"],
          orderBy: ["created_at", "desc"],
        },
      },
    })

    expect(user).type.toBe<
      Pick<User, "id" | "name"> & {
        messages: Pick<Message, "id" | "content">[]
      }
    >()
  })
})

describe("getOne - hasMany via junction", () => {
  test("given [M:N include, field array] should [nest as array]", async () => {
    const conversation = await k.getOne(conversationsModel, {
      fields: ["id", "title"],
      includes: { participants: ["name"] },
    })

    expect(conversation).type.toBe<
      Pick<Conversation, "id" | "title"> & {
        participants: Pick<User, "name">[]
      }
    >()
  })
})

describe("getOne - hasOne + hasMany", () => {
  test("given [multiple includes, mixed cardinality] should [return all nested]", async () => {
    const conversation = await k.getOne(conversationsModel, {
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

    expect(conversation).type.toBe<
      Pick<Conversation, "id" | "title"> & {
        participants: Pick<User, "name">[]
        messages: Pick<Message, "id" | "created_at">[]
      }
    >()
  })
})
