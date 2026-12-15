import assert from "node:assert/strict"
import { describe, test, before, after } from "node:test"

import {
  categoriesModel,
  usersModel,
  messagesModel,
  conversationsModel,
} from "@test-utils/models.js"
import { seedData } from "@test-utils/seed.js"
import { buildKnex, setupSchema } from "@test-utils/setup.js"
import type { Knex } from "knex"
import { buildK } from "../build-k.js"
import type { K } from "../build-k.js"
import { KValidationError } from "../k-error.js"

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

describe("findMany - no includes", () => {
  test("given [fields only] should [return all records with selected fields]", async () => {
    const users = await k.findMany(usersModel, {
      fields: ["id", "name"],
    })

    assert.equal(users.length, 3)
    assert.ok(users[0])
    assert.deepEqual(Object.keys(users[0]).sort(), ["id", "name"])
  })

  test("given [where with scalar] should [filter by equality]", async () => {
    const users = await k.findMany(usersModel, {
      fields: ["id", "name"],
      where: { role: "admin" },
    })

    assert.equal(users.length, 2)

    const names = users.map(u => u.name)

    assert.ok(names.includes("Alice"))
    assert.ok(names.includes("Bob"))
  })

  test("given [where with array] should [filter by whereIn]", async () => {
    const users = await k.findMany(usersModel, {
      fields: ["id", "name"],
      where: { id: ["u1", "u3"] },
    })

    assert.equal(users.length, 2)

    const names = users.map(u => u.name)

    assert.ok(names.includes("Alice"))
    assert.ok(names.includes("Charlie"))
  })

  test("given [where with comparison operators] should [filter by gt/lt/gte/lte]", async () => {
    // m1=10:00, m2=10:01, m3=10:02, m4=2025-01-02T09:00
    const gtMessages = await k.findMany(messagesModel, {
      fields: ["id"],
      where: { created_at: { gt: "2025-01-01T10:01" } },
    })

    assert.equal(gtMessages.length, 2) // m3, m4

    const ltMessages = await k.findMany(messagesModel, {
      fields: ["id"],
      where: { created_at: { lt: "2025-01-01T10:01" } },
    })

    assert.equal(ltMessages.length, 1) // m1

    const lteMessages = await k.findMany(messagesModel, {
      fields: ["id"],
      where: { created_at: { lte: "2025-01-01T10:01" } },
    })

    assert.equal(lteMessages.length, 2) // m1, m2

    const gteMessages = await k.findMany(messagesModel, {
      fields: ["id"],
      where: { created_at: { gte: "2025-01-02T09:00" } },
    })

    assert.equal(gteMessages.length, 1) // m4
  })

  test("given [orderBy desc] should [sort results descending]", async () => {
    const users = await k.findMany(usersModel, {
      fields: ["id", "name"],
      orderBy: ["name", "desc"],
    })

    assert.ok(users[0])
    assert.ok(users[1])
    assert.ok(users[2])
    assert.equal(users[0].name, "Charlie")
    assert.equal(users[1].name, "Bob")
    assert.equal(users[2].name, "Alice")
  })

  test("given [limit and offset] should [paginate results]", async () => {
    const page = await k.findMany(usersModel, {
      fields: ["id", "name"],
      orderBy: ["name", "asc"],
      limit: 2,
      offset: 1,
    })

    assert.equal(page.length, 2)
    assert.ok(page[0])
    assert.ok(page[1])
    assert.equal(page[0].name, "Bob")
    assert.equal(page[1].name, "Charlie")
  })

  test("given [no matching records] should [return empty array]", async () => {
    const users = await k.findMany(usersModel, {
      fields: ["id"],
      where: { id: "nonexistent" },
    })

    assert.deepEqual(users, [])
  })

  test("given [dotted where on 1:N relation] should [filter via WHERE EXISTS]", async () => {
    const messages = await k.findMany(messagesModel, {
      fields: ["id", "content"],
      where: { "user.name": "Alice" },
    })

    // Alice (u1) sent m1 (Hello) and m3 (How are you?)
    assert.equal(messages.length, 2)

    const contents = messages.map(m => m.content).sort()

    assert.deepEqual(contents, ["Hello", "How are you?"])
  })

  test("given [dotted where on M:N relation] should [filter via WHERE EXISTS through junction]", async () => {
    const conversations = await k.findMany(conversationsModel, {
      fields: ["id", "title"],
      where: { "participants.name": "Alice" },
    })

    // Alice (u1) is participant in c1 (General) only
    assert.equal(conversations.length, 1)
    assert.ok(conversations[0])
    assert.equal(conversations[0].title, "General")
  })

  test("given [invalid dotted where alias] should [throw KValidationError]", async () => {
    await assert.rejects(
      () =>
        k.findMany(messagesModel, {
          fields: ["id"],
          where: { "nonexistent.name": "Alice" },
        }),
      (error: unknown) => {
        assert.ok(error instanceof KValidationError)

        return true
      }
    )
  })
})

describe("findMany - hasOne", () => {
  test("given [include with direct FK] should [nest as single object]", async () => {
    const messages = await k.findMany(messagesModel, {
      fields: ["id", "content"],
      where: { id: "m1" },
      includes: { user: ["name", "email"] },
    })

    assert.equal(messages.length, 1)
    assert.ok(messages[0])
    assert.equal(messages[0].content, "Hello")
    assert.equal(messages[0].user.name, "Alice")
    assert.equal(messages[0].user.email, "alice@test.com")
  })

  test("given [multiple hasOne includes] should [nest all as single objects]", async () => {
    const messages = await k.findMany(messagesModel, {
      fields: ["id", "content"],
      where: { id: "m1" },
      includes: {
        user: ["name"],
        conversation: ["title"],
      },
    })

    assert.equal(messages.length, 1)
    assert.ok(messages[0])
    assert.equal(messages[0].user.name, "Alice")
    assert.equal(messages[0].conversation.title, "General")
  })

  test("given [include with inner where] should [filter related rows]", async () => {
    const messages = await k.findMany(messagesModel, {
      fields: ["id", "content"],
      where: { conversation_id: "c1" },
      includes: {
        conversation: { fields: ["title"], where: { title: "General" } },
      },
    })

    assert.equal(messages.length, 3) // m1, m2, m3

    for (const message of messages) {
      assert.deepEqual(message.conversation, { title: "General" })
    }
  })

  test("given [no matching main rows] should [return empty array early]", async () => {
    const messages = await k.findMany(messagesModel, {
      fields: ["id"],
      where: { id: "nonexistent" },
      includes: { user: ["name"] },
    })

    assert.deepEqual(messages, [])
  })

  test("given [invalid include alias] should [throw KValidationError]", async () => {
    await assert.rejects(
      () =>
        k.findMany(usersModel, {
          fields: ["id"],
          includes: { nonexistent: ["id"] },
        }),
      (error: unknown) => {
        assert.ok(error instanceof KValidationError)

        return true
      }
    )
  })
})

describe("findMany - hasMany", () => {
  test("given [include with inner orderBy] should [order related results]", async () => {
    const users = await k.findMany(usersModel, {
      fields: ["id", "name"],
      where: { id: "u1" },
      includes: {
        messages: {
          fields: ["content", "created_at"],
          orderBy: ["created_at", "desc"],
        },
      },
    })

    assert.equal(users.length, 1)
    assert.ok(users[0])

    // Alice (u1) sent m1 (10:00) and m3 (10:02) — desc puts m3 first
    const messages = users[0].messages

    assert.ok(messages[0])
    assert.equal(messages[0].content, "How are you?")
    assert.equal(messages[0].created_at, "2025-01-01T10:02")
  })
})

describe("findMany - hasMany via junction", () => {
  test("given [M:N include] should [stitch related as array]", async () => {
    const conversations = await k.findMany(conversationsModel, {
      fields: ["id", "title"],
      where: { id: "c1" },
      includes: { participants: ["name"] },
    })

    assert.equal(conversations.length, 1)
    assert.ok(conversations[0])

    const { participants } = conversations[0]
    const names = participants.map(p => p.name)

    assert.equal(conversations[0].title, "General")
    assert.ok(names.includes("Alice"))
    assert.ok(names.includes("Bob"))
  })

  test("given [M:N include with inner orderBy] should [order related results]", async () => {
    const conversations = await k.findMany(conversationsModel, {
      fields: ["id", "title"],
      where: { id: "c1" },
      includes: {
        participants: { fields: ["name"], orderBy: ["name", "asc"] },
      },
    })

    assert.equal(conversations.length, 1)
    assert.ok(conversations[0])

    const { participants } = conversations[0]

    assert.equal(participants.length, 2)
    assert.ok(participants[0])
    assert.ok(participants[1])
    assert.equal(participants[0].name, "Alice")
    assert.equal(participants[1].name, "Bob")
  })

  test("given [M:N include with inner where] should [return empty array for unmatched main rows]", async () => {
    // Alice (u1) is only in c1 — c2 gets no matching participant
    const conversations = await k.findMany(conversationsModel, {
      fields: ["id", "title"],
      includes: {
        participants: { fields: ["name"], where: { name: "Alice" } },
      },
    })

    assert.equal(conversations.length, 2)

    const c1 = conversations.find(c => c.id === "c1")
    const c2 = conversations.find(c => c.id === "c2")

    assert.ok(c1)
    assert.ok(c2)
    assert.equal(c1.participants.length, 1)
    assert.equal(c1.participants[0]?.name, "Alice")
    assert.deepEqual(c2.participants, [])
  })
})

describe("findMany - self-referential", () => {
  test("given [self-referential include] should [fetch related record from same table]", async () => {
    const categories = await k.findMany(categoriesModel, {
      fields: ["id", "name"],
      where: { id: "cat2" },
      includes: { parent: ["name"] },
    })

    assert.equal(categories.length, 1)
    assert.ok(categories[0])
    assert.equal((categories[0]["parent"] as { name: string })["name"], "Root")
  })

  test("given [dotted where on self-referential relation] should [filter via aliased WHERE EXISTS]", async () => {
    // categories whose parent's name is "Root" — only cat2 qualifies
    const categories = await k.findMany(categoriesModel, {
      fields: ["id", "name"],
      where: { "parent.name": "Root" },
    })

    assert.equal(categories.length, 1)
    assert.ok(categories[0])
    assert.equal(categories[0]["name"], "Child")
  })
})
