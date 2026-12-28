import { deepStrictEqual, rejects } from "node:assert"
import { afterEach, beforeEach, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK, findQueryContexts } from "#self/_test-utils/setup.ts"
import { buildK } from "#self/build-k.ts"
import type { KInstance } from "#self/build-k.ts"
import { KValidationError } from "#self/k-error.ts"

let k: KInstance<TestModels>

beforeEach(async () => {
  k = await buildTestK()
})

afterEach(() => k.db.destroy())

const toIds = (rows: { id: number }[]) =>
  rows.map(({ id }) => id).toSorted((a, b) => a - b)

describe("writes/update-many/update-many :: updateMany :: valid", () => {
  test("given [a where and data] should [update the rows that match, and return them]", async () => {
    const rows = await k.updateMany("todos", {
      where: { comments: { some: { author_id: 3 } } },
      data: { status: "done" },
      fields: ["id"],
    })

    deepStrictEqual(toIds(rows), [1, 4])
    deepStrictEqual(
      await k.db("todos").where("status", "done").orderBy("id").pluck("id"),
      [1, 2, 4]
    )
  })

  test("given [a batch] should [return the rows of every batch, flat]", async () => {
    const rows = await k.updateMany("todos", {
      where: { status: "open" },
      data: { status: "done" },
      fields: ["id"],
      batch: { size: 3 },
    })

    deepStrictEqual(toIds(rows), [1, 3, 4, 5])
  })

  test("given [a where on a column with a write transform] should [match the value as given]", async () => {
    const shoutingK = buildK({
      db: k.db,
      models: [
        {
          table: "todos",
          transforms: () => ({
            title: { write: (title: string) => title.toUpperCase() },
          }),
        },
      ],
    })

    deepStrictEqual(
      toIds(
        await shoutingK.updateMany("todos", {
          where: { title: "Fix bug" },
          data: { title: "Fix the bug" },
          fields: ["id"],
        })
      ),
      [4]
    )
  })

  test("given [a label and a batch] should [put the call in the query of the ids, and in the query of each batch]", async () => {
    const call = { fn: "updateMany", table: "todos", label: "todos/close" }

    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.updateMany("todos", {
          label: "todos/close",
          where: { comments: { some: { author_id: 3 } } },
          data: { status: "done" },
          fields: ["id"],
          batch: { size: 1 },
        })
      ),
      [call, call, call]
    )
  })
})

describe("writes/update-many/update-many :: updateMany :: invalid", () => {
  test("given [an empty where] should [throw a KValidationError, and update no row]", async () => {
    await rejects(
      k.updateMany("todos", {
        where: {},
        data: { status: "done" },
        fields: ["id"],
      }),
      KValidationError
    )
    deepStrictEqual(await k.count("todos", { where: { status: "done" } }), 1)
  })

  test("given [empty fields and a batch] should [throw a KValidationError before the first batch, and update no row]", async t => {
    const onError = t.mock.fn()

    await rejects(
      k.updateMany("todos", {
        where: { status: "open" },
        data: { status: "done" },
        // @ts-expect-error Fields from outside the types
        fields: [],
        batch: { size: 1, onError },
      }),
      KValidationError
    )
    deepStrictEqual(
      [
        onError.mock.callCount(),
        await k.count("todos", { where: { status: "done" } }),
      ],
      [0, 1]
    )
  })
})
