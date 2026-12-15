import assert from "node:assert/strict"
import { describe, test, beforeEach, afterEach } from "node:test"

import { usersModel } from "@test-utils/models.js"
import { seedData } from "@test-utils/seed.js"
import { buildKnex, setupSchema } from "@test-utils/setup.js"
import type { Knex } from "knex"
import { buildK } from "../build-k.js"
import type { K } from "../build-k.js"
import { KError } from "../k-error.js"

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

describe("createMany", () => {
  test("given [array of data] should [insert all and return created records]", async () => {
    const data = [
      { id: "u4", name: "Diana", email: "diana@test.com", role: "member" },
      { id: "u5", name: "Eve", email: "eve@test.com", role: "viewer" },
    ]

    const created = await k.createMany(usersModel, { data })

    assert.equal(created.length, 2)
    assert.deepEqual(created, data)
  })

  test("given [batchSize smaller than data] should [call onBatchComplete per batch]", async () => {
    const data = [
      { id: "u6", name: "Frank", email: "frank@test.com", role: "member" },
      { id: "u7", name: "Grace", email: "grace@test.com", role: "member" },
      { id: "u8", name: "Hank", email: "hank@test.com", role: "viewer" },
    ]

    const batchResults: number[] = []

    const created = await k.createMany(usersModel, {
      data,
      batchSize: 2,
      onBatchComplete: results => {
        batchResults.push(results.length)
      },
    })

    assert.equal(created.length, 3)
    assert.deepEqual(batchResults, [2, 1])
  })

  test("given [failing batch without error handler] should [throw KError]", async () => {
    // u1 already exists — duplicate primary key triggers a DB constraint error
    await assert.rejects(
      () =>
        k.createMany(usersModel, {
          data: [
            { id: "u1", name: "Dupe", email: "dupe@test.com", role: "member" },
          ],
        }),
      (error: unknown) => {
        assert.ok(error instanceof KError)

        return true
      }
    )
  })

  test("given [failing batch with error handler] should [call handler and skip bad batch]", async () => {
    const errors: KError[] = []

    // batchSize=1 so each record is its own batch
    // u100 is new (ok), u1 already exists (fails)
    const created = await k.createMany(usersModel, {
      data: [
        { id: "u100", name: "Valid", email: "valid@test.com", role: "member" },
        { id: "u1", name: "Dupe", email: "dupe@test.com", role: "member" },
      ],
      batchSize: 1,
      onBatchError: error => {
        errors.push(error)
      },
    })

    assert.equal(errors.length, 1)
    assert.ok(errors[0] instanceof KError)
    assert.equal(created.length, 1)
    assert.ok(created[0])
    assert.equal(created[0]["name"], "Valid")
  })
})
