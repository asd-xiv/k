import { describe, expect, test } from "tstyche"

import type { TestModels } from "#self/_test-utils/models.ts"
import type { KInstance } from "#self/build-k.ts"

declare const k: KInstance<TestModels>

describe("reads/find-one/find-one :: findOne :: valid", () => {
  test("given [fields and includes] should [return the row or undefined]", async () => {
    expect(
      await k.findOne("todos", {
        fields: ["title"],
        where: { id: 1 },
        include: { owner: { fields: ["name"] } },
      })
    ).type.toBe<{ title: string; owner: { name: string } | null } | undefined>()
  })
})

describe("reads/find-one/find-one :: findOne :: invalid", () => {
  test("given [a limit] should [fail on it]", () => {
    void k.findOne("todos", {
      fields: ["title"],
      // @ts-expect-error 'limit' does not exist in type 'FindOneOptions<
      limit: 1,
    })
  })
})
