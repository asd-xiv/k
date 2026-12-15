import assert from "node:assert/strict"
import { describe, test, before, after } from "node:test"

import type { Knex } from "knex"
import { buildK } from "../build-k.ts"
import type { K } from "../build-k.ts"
import { usersModel } from "#test-utils/models.ts"
import { seedData } from "#test-utils/seed.ts"
import { buildKnex, setupSchema } from "#test-utils/setup.ts"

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

describe("exists", () => {
  test("given [matching where] should [return true]", async () => {
    const doesExist = await k.exists(usersModel, {
      where: { id: "u1" },
    })

    assert.equal(doesExist, true)
  })

  test("given [no matching where] should [return false]", async () => {
    const doesExist = await k.exists(usersModel, {
      where: { id: "nonexistent" },
    })

    assert.equal(doesExist, false)
  })
})
