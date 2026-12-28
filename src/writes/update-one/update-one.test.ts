import { deepStrictEqual, rejects } from "node:assert"
import { after, before, describe, test } from "node:test"

import type { TestModels } from "#self/_test-utils/models.ts"
import { buildTestK, findQueryContexts } from "#self/_test-utils/setup.ts"
import type { KInstance } from "#self/build-k.ts"

let k: KInstance<TestModels>

before(async () => {
  k = await buildTestK()
})

after(() => k.db.destroy())

describe("writes/update-one/update-one :: updateOne :: valid", () => {
  test("given [the primary key of the model, and data] should [update that row, and return it]", async () => {
    deepStrictEqual(
      await k.updateOne("tags", {
        where: { slug: "bug" },
        data: { name: "Bugs" },
        fields: ["slug", "name"],
      }),
      { slug: "bug", name: "Bugs" }
    )
  })

  test("given [a label] should [name the call and the label on its query]", async () => {
    deepStrictEqual(
      await findQueryContexts(k.db, () =>
        k.updateOne("tags", {
          label: "tag/rename",
          where: { slug: "question" },
          data: { name: "Questions" },
          fields: ["slug"],
        })
      ),
      [{ fn: "updateOne", table: "tags", label: "tag/rename" }]
    )
  })
})

describe("writes/update-one/update-one :: updateOne :: invalid", () => {
  test("given [a primary key no row has] should [throw a KNotFoundError naming the id, a buffer as hex]", async () => {
    const hash = Buffer.from("ab")

    await rejects(
      k.updateOne("todos", {
        where: { id: 0 },
        data: { title: "x" },
        fields: ["id"],
      }),
      {
        name: "KNotFoundError",
        message: "@asd14/k/updateOne: no 'todos' row has id '0'",
      }
    )
    await rejects(
      k.updateOne("tags", {
        where: { slug: hash as never },
        data: { name: "x" },
        fields: ["slug"],
      }),
      {
        name: "KNotFoundError",
        message: "@asd14/k/updateOne: no 'tags' row has slug '6162'",
      }
    )
  })
})
