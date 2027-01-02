import { rejects, strictEqual } from "node:assert"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, test } from "node:test"

import { buildKnex } from "#self/_test-utils/setup.ts"
import { buildK } from "#self/build-k.ts"

describe("build-k :: transaction :: valid", () => {
  test("given [behavior immediate, and another connection to the file] should [take the write lock before the first read, and commit its writes]", async () => {
    const dir = mkdtempSync(join(tmpdir(), "k-"))
    const connection = { filename: join(dir, "k.sqlite") }
    const k = buildK({ db: buildKnex({ connection }) })
    const other = buildKnex({ connection })

    try {
      // Fail at once on a held lock, in place of waiting 5 seconds
      await other.raw("PRAGMA busy_timeout = 0")

      const value = await k.transaction(
        async trx => {
          await rejects(other.raw("BEGIN IMMEDIATE"), { code: "SQLITE_BUSY" })
          // The other connection still reads, as it would not on "exclusive"
          await other.raw("select count(*) from sqlite_master")
          await trx.db.schema.createTable("k_commit", table => {
            table.integer("id")
          })

          return "done"
        },
        { behavior: "immediate" }
      )

      strictEqual(value, "done")
      strictEqual(await other.schema.hasTable("k_commit"), true)

      // Without it, the lock waits for the first write
      await k.transaction(async () => {
        await other.raw("BEGIN IMMEDIATE")
        await other.raw("ROLLBACK")
      })
    } finally {
      await other.destroy()
      await k.db.destroy()
      rmSync(dir, { recursive: true })
    }
  })
})
