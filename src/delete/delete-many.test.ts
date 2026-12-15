import assert from "node:assert/strict"
import { describe, test, beforeEach, afterEach } from "node:test"

import type { Knex } from "knex"
import { buildK } from "../build-k.ts"
import type { K } from "../build-k.ts"
import { KError } from "../k-error.ts"
import { messagesModel } from "#test-utils/models.ts"
import { seedData } from "#test-utils/seed.ts"
import { IS_POSTGRES, buildKnex, setupSchema } from "#test-utils/setup.ts"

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

describe("deleteMany", () => {
  test("given [where clause] should [delete matching and return count]", async () => {
    // c1 has 3 messages (m1, m2, m3)
    const count = await k.deleteMany(messagesModel, {
      where: { conversation_id: "c1" },
    })

    assert.equal(count, 3)

    const remaining = await knex("messages").select("id")

    // m4 is in c2
    assert.equal(remaining.length, 1)
  })

  test("given [no matching where] should [return 0]", async () => {
    const count = await k.deleteMany(messagesModel, {
      where: { id: "nonexistent" },
    })

    assert.equal(count, 0)
  })
})

describe("deleteMany — batched mode", () => {
  test("given [batchSize > 0] should [delete in batches and call onBatchComplete per batch]", async () => {
    const batchCounts: number[] = []

    // c1 has 3 messages: m1, m2, m3
    const total = await k.deleteMany(messagesModel, {
      where: { conversation_id: "c1" },
      batchSize: 2,
      onBatchComplete: count => {
        batchCounts.push(count)
      },
    })

    assert.equal(total, 3)
    assert.deepEqual(batchCounts, [2, 1])

    const remaining = await knex("messages").select("id")

    assert.equal(remaining.length, 1) // only m4
  })

  test(
    "given [batch error without handler] should [throw KError]",
    { skip: IS_POSTGRES && "SQLite trigger syntax, step 8 replaces it" },
    async () => {
      await knex.raw(`
      CREATE TRIGGER prevent_delete_messages
      BEFORE DELETE ON messages
      BEGIN
        SELECT RAISE(ABORT, 'test: delete prevented');
      END
    `)

      await assert.rejects(
        () =>
          k.deleteMany(messagesModel, {
            where: { id: "m4" },
            batchSize: 1,
          }),
        (error: unknown) => {
          assert.ok(error instanceof KError)

          return true
        }
      )
    }
  )

  test(
    "given [batch error with handler] should [call handler and continue]",
    { skip: IS_POSTGRES && "SQLite trigger syntax, step 8 replaces it" },
    async () => {
      await knex.raw(`
      CREATE TRIGGER prevent_delete_messages
      BEFORE DELETE ON messages
      BEGIN
        SELECT RAISE(ABORT, 'test: delete prevented');
      END
    `)

      const errors: KError[] = []
      const total = await k.deleteMany(messagesModel, {
        where: { id: "m4" },
        batchSize: 1,
        onBatchError: error => {
          errors.push(error)
        },
      })

      assert.equal(errors.length, 1)
      assert.ok(errors[0] instanceof KError)
      assert.equal(total, 0)
    }
  )
})
