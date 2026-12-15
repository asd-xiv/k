import assert from "node:assert/strict"
import { describe, test, before, after } from "node:test"

import { usersModel, messagesModel } from "@test-utils/models.js"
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

describe("count", () => {
  test("given [no where clause] should [return total count]", async () => {
    const total = await k.count(usersModel)

    assert.equal(total, 3)
  })

  test("given [where clause] should [return filtered count]", async () => {
    const total = await k.count(messagesModel, {
      where: { conversation_id: "c1" },
    })

    assert.equal(total, 3)
  })

  test("given [no matching records] should [return zero]", async () => {
    const total = await k.count(usersModel, {
      where: { id: "nonexistent" },
    })

    assert.equal(total, 0)
  })
})
