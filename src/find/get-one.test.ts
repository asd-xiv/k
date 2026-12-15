import assert from "node:assert/strict"
import { describe, test, before, after } from "node:test"

import { usersModel } from "@test-utils/models.js"
import { seedData } from "@test-utils/seed.js"
import { buildKnex, setupSchema } from "@test-utils/setup.js"
import type { Knex } from "knex"
import { buildK } from "../build-k.js"
import type { K } from "../build-k.js"
import { KNotFoundError } from "../k-error.js"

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

describe("getOne", () => {
  test("given [matching where] should [return the record]", async () => {
    const user = await k.getOne(usersModel, {
      fields: ["id", "name"],
      where: { id: "u2" },
    })

    assert.equal(user.name, "Bob")
  })

  test("given [no matching record] should [throw KError with kind not_found]", async () => {
    await assert.rejects(
      () =>
        k.getOne(usersModel, {
          fields: ["id"],
          where: { id: "nonexistent" },
        }),
      (error: unknown) => {
        assert.ok(error instanceof KNotFoundError)

        return true
      }
    )
  })
})
