import { rejects } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK } from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"

let k: KInstance<TestModels>

before(async () => {
  k = await buildTestK({ isSeeded: false })
})

after(() => k.db.destroy())

describe("writes/create/create :: create :: invalid", () => {
  test("given [a trigger that skips the insert] should [throw a KError naming the table]", async () => {
    await k.db.raw(
      "create function k_skip() returns trigger language plpgsql as 'begin return null; end'"
    )
    await k.db.raw(
      "create trigger k_skip before insert on tags for each row execute function k_skip()"
    )

    try {
      await rejects(
        k.create("tags", {
          data: { slug: "todo", name: "Todo" },
          fields: ["slug"],
        }),
        { name: "KError", message: /'tags'/ }
      )
    } finally {
      // The tables of the next test drop the trigger, not the function
      await k.db.raw("drop function k_skip() cascade")
    }
  })

  test("given [an email the table has] should [throw the error of the driver]", async () => {
    const create = () =>
      k.create("users", {
        data: { name: "Ada", email: "ada@example.com" },
        fields: ["id"],
      })

    await create()
    await rejects(create, { code: "23505" })
  })
})
