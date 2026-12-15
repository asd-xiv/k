import assert from "node:assert/strict"
import { describe, test, beforeEach, afterEach, before, after } from "node:test"

import type { Knex } from "knex"
import { buildK } from "../build-k.ts"
import type { K } from "../build-k.ts"
import { KError } from "../k-error.ts"
import { usersModel } from "#test-utils/models.ts"
import { seedData } from "#test-utils/seed.ts"
import { IS_POSTGRES, buildKnex, setupSchema } from "#test-utils/setup.ts"

describe("create", () => {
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

  test("given [valid data] should [insert and return the record]", async () => {
    const userData = {
      id: "u4",
      name: "Diana",
      email: "diana@test.com",
      role: "member",
    }
    const user = await k.create(usersModel, { data: userData })

    assert.deepEqual(user, userData)
  })
})

describe(
  "create — insert silently skipped",
  { skip: IS_POSTGRES && "SQLite trigger syntax, step 8 replaces it" },
  () => {
    let knex2: Knex

    before(async () => {
      knex2 = buildKnex()
      await setupSchema(knex2)

      // RAISE(IGNORE) in a BEFORE INSERT trigger silently aborts the insert
      // without throwing — returning [] from .insert().returning("*")
      await knex2.raw(`
      CREATE TRIGGER skip_insert_users
      BEFORE INSERT ON users
      BEGIN
        SELECT RAISE(IGNORE);
      END
    `)
    })

    after(async () => {
      await knex2.destroy()
    })

    test("given [insert returns no rows] should [throw KError naming the table]", async () => {
      await assert.rejects(
        () =>
          buildK({ db: knex2 }).create(usersModel, {
            data: { id: "u1", name: "Alice", email: "a@b.com", role: "admin" },
          }),
        (error: unknown) => {
          assert.ok(error instanceof KError)
          assert.ok(error.message.includes("users"))

          return true
        }
      )
    })
  }
)
