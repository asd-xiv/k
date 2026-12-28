import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { KInstance } from "#self/build-k.ts"

declare const k: KInstance<TestModels>

describe("reads/find-one/find-one :: findOne :: valid", () => {
  test("given [fields and includes] should [return the row or undefined]", async () => {
    expect(
      await k.findOne("todos", {
        fields: ["id", "title"],
        where: { id: 1 },
        include: { owner: { fields: ["id", "name"] } },
      })
    ).type.toBe<
      | {
          id: number
          title: string
          owner: { id: number; name: string } | null
        }
      | undefined
    >()
  })
})

describe("reads/find-one/find-one :: findOne :: invalid", () => {
  test("given [fields without the primary key] should [fail, and name the key]", () => {
    // @ts-expect-error is not assignable to type '"fields must name the primary key 'id'"'
    void k.findOne("todos", { fields: ["title"] })
  })

  test("given [a limit] should [fail on it]", () => {
    void k.findOne("todos", {
      fields: ["id", "title"],
      // @ts-expect-error 'limit' does not exist in type 'FindOneOptions<
      limit: 1,
    })
  })
})
