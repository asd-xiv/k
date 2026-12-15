import assert from "node:assert/strict"
import { describe, test, beforeEach, afterEach } from "node:test"

import type { Knex } from "knex"
import { buildK } from "../build-k.ts"
import type { K } from "../build-k.ts"
import { KNotFoundError } from "../k-error.ts"
import { messagesModel } from "#test-utils/models.ts"
import type { Message } from "#test-utils/models.ts"
import { seedData } from "#test-utils/seed.ts"
import { buildKnex, setupSchema } from "#test-utils/setup.ts"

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
