import assert from "node:assert/strict"
import { describe, test, before, after } from "node:test"

import {
  usersModel,
  messagesModel,
  conversationsModel,
} from "@test-utils/models.js"
import { seedData } from "@test-utils/seed.js"
import { buildKnex, setupSchema } from "@test-utils/setup.js"
import type { Knex } from "knex"
import { buildK } from "../build-k.js"
import type { K } from "../build-k.js"

let knex: Knex
let k: K

before(async () => {
  knex = buildKnex()
  k = buildK({ db: knex })
  await setupSchema(knex)
  await seedData(knex)
})

after(async () => {
  await knex.destroy()
})

describe("findOne - no includes", () => {
  test("given [matching where] should [return single record with selected fields]", async () => {
    const user = await k.findOne(usersModel, {
      fields: ["id", "name", "email"],
      where: { id: "u1" },
    })

    assert.ok(user)
    assert.equal(user.name, "Alice")
    assert.equal(user.email, "alice@test.com")
  })

  test("given [no match] should [return undefined]", async () => {
    const user = await k.findOne(usersModel, {
      fields: ["id"],
      where: { id: "nonexistent" },
    })

    assert.equal(user, undefined)
  })
})

describe("findOne - hasOne", () => {
  test("given [N:1 include] should [nest related record as single object]", async () => {
    const message = await k.findOne(messagesModel, {
      fields: ["id", "content"],
      where: { id: "m1" },
      includes: { user: ["name", "email"] },
    })

    assert.ok(message)
    assert.equal(message.content, "Hello")
    assert.equal(message.user.name, "Alice")
    assert.equal(message.user.email, "alice@test.com")
  })

  test("given [N:1 include with where filter] should [return undefined when no match]", async () => {
    // m2 was sent by Bob (u2), but we filter user by role="viewer" — no match
    const message = await k.findOne(messagesModel, {
      fields: ["id", "content"],
      where: { id: "m2" },
      includes: {
        user: { fields: ["name"], where: { role: "viewer" } },
      },
    })

    assert.ok(message)
    assert.equal(message.user, undefined)
  })
})

describe("findOne - hasMany", () => {
  test("given [1:N include] should [nest related records as array]", async () => {
    const user = await k.findOne(usersModel, {
      fields: ["id", "name"],
      where: { id: "u1" },
      includes: { messages: ["content", "created_at"] },
    })

    assert.ok(user)

    const contents = user.messages.map(m => m.content).sort()

    assert.deepEqual(contents, ["Hello", "How are you?"])
  })

  test("given [1:N include with orderBy] should [order nested array]", async () => {
    const user = await k.findOne(usersModel, {
      fields: ["id", "name"],
      where: { id: "u1" },
      includes: {
        messages: {
          fields: ["content", "created_at"],
          orderBy: ["created_at", "desc"],
        },
      },
    })

    assert.ok(user)
    assert.equal(user.messages[0]?.content, "How are you?")
    assert.equal(user.messages[1]?.content, "Hello")
  })
})

describe("findOne - hasMany via junction", () => {
  test("given [M:N include] should [nest related records as array]", async () => {
    const conversation = await k.findOne(conversationsModel, {
      fields: ["id", "title"],
      where: { id: "c1" },
      includes: { participants: ["name"] },
    })

    assert.ok(conversation)

    const names = conversation.participants
      .map((p: { name: string }) => p.name)
      .sort()

    assert.deepEqual(names, ["Alice", "Bob"])
  })
})

describe("findOne - hasOne + hasMany", () => {
  test("given [multiple includes] should [nest all related records]", async () => {
    const conversation = await k.findOne(conversationsModel, {
      fields: ["id", "title"],
      where: { id: "c1" },
      includes: {
        participants: ["name"],
        messages: {
          fields: ["content"],
          orderBy: ["created_at", "asc"],
        },
      },
    })

    assert.ok(conversation)
    assert.equal(conversation.title, "General")
    assert.equal(conversation.participants.length, 2)
    assert.equal(conversation.messages[0]?.content, "Hello")
  })
})
