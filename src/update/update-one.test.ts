import assert from "node:assert/strict"
import { describe, test, beforeEach, afterEach } from "node:test"

import type { Knex } from "knex"
import { buildK } from "../build-k.ts"
import type { K } from "../build-k.ts"
import { KNotFoundError } from "../k-error.ts"
import { usersModel } from "#test-utils/models.ts"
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

describe("updateOne", () => {
  test("given [existing id and data] should [update and return the record]", async () => {
    const updated = await k.updateOne(usersModel, {
      id: "u1",
      data: { name: "Alice Updated" },
    })

    assert.deepEqual(updated, {
      id: "u1",
      name: "Alice Updated",
      email: "alice@test.com",
      role: "admin",
    })
  })

  test("given [nonexistent id] should [throw KError with kind not_found]", async () => {
    await assert.rejects(
      () =>
        k.updateOne(usersModel, {
          id: "nonexistent",
          data: { name: "Ghost" },
        }),
      (error: unknown) => {
        assert.ok(error instanceof KNotFoundError)

        return true
      }
    )
  })
})
