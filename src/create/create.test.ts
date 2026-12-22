import { deepStrictEqual, rejects } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import {
  IS_POSTGRES,
  buildTestK,
  findQueryContexts,
} from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"

let k: KInstance<TestModels>

before(async () => {
  k = await buildTestK({ isSeeded: false })
})

after(() => k.db.destroy())

describe("create/create :: create :: valid", () => {
  test("given [data and fields] should [insert a row, and return it, with the columns the database set]", async () => {
    deepStrictEqual(
      await k.create("users", {
        data: { name: "Ada", email: "ada@example.com" },
        fields: ["id", "name"],
      }),
      { id: 1, name: "Ada" }
    )
  })

  test("given [a label] should [name the call and the label on its query]", async () => {
    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.create("users", {
          label: "signup",
          data: { name: "Grace", email: "grace@example.com" },
          fields: ["id"],
        })
      ),
      [{ fn: "create", table: "users", label: "signup" }]
    )
  })
})

describe("create/create :: create :: invalid", () => {
  test("given [a trigger that skips the insert] should [throw a KError naming the table]", async () => {
    if (IS_POSTGRES) {
      await k.db.raw(
        "create function k_skip() returns trigger language plpgsql as 'begin return null; end'"
      )
      await k.db.raw(
        "create trigger k_skip before insert on tags for each row execute function k_skip()"
      )
    } else {
      await k.db.raw(
        "create trigger k_skip before insert on tags begin select raise(ignore); end"
      )
    }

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
      if (IS_POSTGRES) await k.db.raw("drop function k_skip() cascade")
    }
  })
})
