import assert from "node:assert/strict"
import { describe, test, beforeEach, afterEach } from "node:test"

import { messagesModel } from "@test-utils/models.js"
import type { Message } from "@test-utils/models.js"
import { seedData } from "@test-utils/seed.js"
import { buildKnex, setupSchema } from "@test-utils/setup.js"
import type { Knex } from "knex"
import { buildK } from "../build-k.js"
import type { K } from "../build-k.js"
import { KNotFoundError } from "../k-error.js"

let knex: Knex
let k: K

beforeEach(async () => {
  knex = buildKnex()
  k = buildK({ db: knex })
  await setupSchema(knex)
  await seedData(knex)
})

afterEach(async () => {
  await knex.destroy()
})

describe("deleteOne", () => {
  test("given [existing id] should [delete the record]", async () => {
    await k.deleteOne(messagesModel, { id: "m1" })

    const row = await knex<Message>("messages").where("id", "m1").first()

    assert.equal(row, undefined)
  })

  test("given [nonexistent id] should [throw KNotFoundError]", async () => {
    await assert.rejects(
      () => k.deleteOne(messagesModel, { id: "nonexistent" }),
      (error: unknown) => {
        assert.ok(error instanceof KNotFoundError)

        return true
      }
    )
  })
})
