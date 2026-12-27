import _buildKnex from "knex"
import type { Knex } from "knex"

import { MODELS } from "./models.ts"
import KNEX_CONFIG from "#example/db/knexfile.js"
import { buildK } from "#self/build-k.ts"
import { toRuntimeModels } from "#self/context.ts"
import type { Context } from "#self/context.ts"
import { getDialect } from "#self/dialects/index.ts"

// The `integration-test` script sets it. Not `DATABASE_URL`, since the tests
// drop tables, and a `DATABASE_URL` set for another project would point them
// at that project's database
const TEST_DB_URL = process.env["K_TEST_DB_URL"]

/**
 * Connect to the Postgres at `K_TEST_DB_URL`, else to the in-memory SQLite of
 * `example/`
 */
const buildKnex = (config: Partial<Knex.Config> = {}): Knex =>
  TEST_DB_URL === undefined
    ? _buildKnex({ ...KNEX_CONFIG, ...config })
    : _buildKnex({
        ...KNEX_CONFIG,
        client: "pg",
        connection: TEST_DB_URL,
        ...config,
      })

/**
 * Build a k on the tables and models of `example/`, with the rows of its seeds
 * unless `isSeeded` is false. Destroy its `db` after the tests
 */
const buildTestK = async ({ isSeeded = true }: { isSeeded?: boolean } = {}) => {
  const db = buildKnex()

  // A Postgres keeps its tables between test files
  await db.migrate.rollback(undefined, true)
  await db.migrate.latest()

  if (isSeeded) await db.seed.run()

  return buildK({ db, models: MODELS })
}

/**
 * Build the context of the same tables and models, for a test of a unit below
 * `buildK`. Destroy its `db` after the tests
 */
const buildTestContext = async ({
  isSeeded = true,
}: { isSeeded?: boolean } = {}): Promise<Context> => {
  const { db } = await buildTestK({ isSeeded })

  const dialect = getDialect((db.client as Knex.Client).dialect)

  return { db, dialect, models: toRuntimeModels({ dialect, models: MODELS }) }
}

// The statements knex sends for a transaction, which no call of k labels
const TRANSACTION_SQL = /^(begin|commit|rollback|savepoint|release)\b/i

/**
 * Run a call of k, and find the k context of each query it sends, in the
 * order they start
 */
const findQueryContexts = async (
  db: Knex,
  call: () => Promise<unknown>
): Promise<unknown[]> => {
  const contexts: unknown[] = []
  const listener = ({
    sql,
    queryContext,
  }: {
    sql: string
    queryContext?: { k?: unknown }
  }) => {
    if (!TRANSACTION_SQL.test(sql)) contexts.push(queryContext?.k)
  }

  db.on("query", listener)
  try {
    await call()
  } finally {
    db.off("query", listener)
  }

  return contexts
}

export { buildKnex, buildTestContext, buildTestK, findQueryContexts }
