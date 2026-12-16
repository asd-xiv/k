import { ok } from "node:assert"
import { describe, test } from "node:test"

import { KError, KNotFoundError, KValidationError } from "./k-error.ts"

describe("k-error :: KNotFoundError, KValidationError :: valid", () => {
  test("given [a KNotFoundError or a KValidationError] should [be an instance of KError]", () => {
    ok(new KNotFoundError("@asd14/k/getOne: x") instanceof KError)
    ok(new KValidationError("@asd14/k/where: x") instanceof KError)
  })
})
