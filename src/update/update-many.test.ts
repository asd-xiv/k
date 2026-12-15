import assert from "node:assert/strict"
import { describe, test, beforeEach, afterEach } from "node:test"

import type { Knex } from "knex"
import { buildK } from "../build-k.ts"
import type { K } from "../build-k.ts"
import { KError } from "../k-error.ts"
import { usersModel } from "#test-utils/models.ts"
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

describe("updateMany", () => {
  test("given [where clause and data] should [update all matching and return them]", async () => {
    // Charlie is a viewer
    const updated = await k.updateMany(usersModel, {
      where: { role: "viewer" },
      data: { role: "member" },
    })

    assert.equal(updated.length, 1)
    assert.ok(updated[0])
    assert.equal(updated[0]["name"], "Charlie")
  })

  test("given [where with array] should [update all matching ids]", async () => {
    const updated = await k.updateMany(usersModel, {
      where: { id: ["u1", "u2"] },
      data: { email: "updated@test.com" },
    })

    assert.equal(updated.length, 2)

    for (const user of updated) {
      assert.equal(user["email"], "updated@test.com")
    }
  })
})

describe("updateMany - batched mode", () => {
  test("given [batchSize > 0] should [update in batches and call onBatchComplete per batch]", async () => {
    const batchResults: number[] = []

    // admin users: Alice (u1), Bob (u2)
    const updated = await k.updateMany(usersModel, {
      where: { role: "admin" },
      data: { role: "member" },
      batchSize: 1,
      onBatchComplete: results => {
        batchResults.push(results.length)
      },
    })

    assert.equal(updated.length, 2)
    assert.deepEqual(batchResults, [1, 1])

    for (const user of updated) {
      assert.equal(user["role"], "member")
    }
  })

  test(
    "given [batch error without handler] should [throw KError]",
    { skip: IS_POSTGRES && "SQLite trigger syntax, step 8 replaces it" },
    async () => {
      // Install a trigger that aborts any UPDATE on users
      await knex.raw(`
      CREATE TRIGGER prevent_update
      BEFORE UPDATE ON users
      BEGIN
        SELECT RAISE(ABORT, 'test: update prevented');
      END
    `)

      // Charlie (u3, viewer) is still unmodified — trigger will abort the batch update
      await assert.rejects(
        () =>
          k.updateMany(usersModel, {
            where: { role: "viewer" },
            data: { role: "member" },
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
      // Install a trigger that aborts any UPDATE on users
      await knex.raw(`
      CREATE TRIGGER prevent_update
      BEFORE UPDATE ON users
      BEGIN
        SELECT RAISE(ABORT, 'test: update prevented');
      END
    `)

      const errors: KError[] = []
      const updated = await k.updateMany(usersModel, {
        where: { role: "viewer" },
        data: { role: "member" },
        batchSize: 1,
        onBatchError: error => {
          errors.push(error)
        },
      })

      assert.equal(errors.length, 1)
      assert.ok(errors[0] instanceof KError)
      assert.deepEqual(updated, [])
    }
  )
})
