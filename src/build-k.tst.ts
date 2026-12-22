import { describe, expect, test } from "tstyche"

import type { KInstance } from "./build-k.ts"
import type { TestModels } from "#self/_test-utils/models.ts"

declare const k: KInstance<TestModels>

describe("build-k :: transaction :: valid", () => {
  test("given [a callback] should [pass it a k of the same models, and return its value]", async () => {
    expect(
      await k.transaction(async trx => {
        expect(trx).type.toBe<KInstance<TestModels>>()

        return trx.count("todos")
      })
    ).type.toBe<number>()
  })
})
