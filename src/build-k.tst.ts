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

describe("build-k :: transaction :: invalid", () => {
  test("given [a behavior other than the three] should [fail on the behavior]", () => {
    void k.transaction(trx => trx.count("todos"), {
      // @ts-expect-error Type '"immediat"' is not assignable to type 'TransactionBehavior | undefined'. Did you mean '"immediate"'?
      behavior: "immediat",
    })
  })
})
