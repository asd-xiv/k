import _buildKnex from "knex"
import type { Knex } from "knex"

import { MODELS } from "./models.ts"
import type { TestModels } from "./models.ts"
import { buildK } from "#self/build-k.ts"
import type { KInstance } from "#self/build-k.ts"
import { toRuntimeModels } from "#self/context.ts"
import type { Context } from "#self/context.ts"
import { getDialect } from "#self/dialects/get-dialect.ts"
import type { Fields, Insertable, TableName } from "#self/types.ts"

// The `integration-test` script sets it. Not `DATABASE_URL`, since the tests
// drop tables, and a `DATABASE_URL` set for another project would point them
// at that project's database
const TEST_DB_URL = process.env["K_TEST_DB_URL"]

/** Whether the tests run on the Postgres of `.docker/k-test-pg.yml` */
const IS_POSTGRES = TEST_DB_URL !== undefined

/** Connect to the Postgres at `K_TEST_DB_URL`, else to an in-memory SQLite */
const buildKnex = (config: Partial<Knex.Config> = {}): Knex =>
  TEST_DB_URL === undefined
    ? _buildKnex({
        client: "better-sqlite3",
        connection: { filename: ":memory:" },
        useNullAsDefault: true,
        ...config,
      })
    : _buildKnex({ client: "pg", connection: TEST_DB_URL, ...config })

// Children first, so no foreign key blocks a drop
const TABLES_BY_DROP_ORDER = [
  "comment_tags",
  "tags",
  "comments",
  "todos",
  "users",
] as const

/**
 * Create the fixture tables. Drop them first, since a Postgres keeps them
 * between test files. On Postgres, `CASCADE` also drops the foreign keys of
 * tables outside the fixture, eg. of an earlier version of it
 */
const setupSchema = async (db: Knex) => {
  for (const table of TABLES_BY_DROP_ORDER) {
    await (IS_POSTGRES
      ? db.raw("drop table if exists ?? cascade", [table])
      : db.schema.dropTableIfExists(table))
  }

  await db.schema.createTable("users", table => {
    table.increments("id")
    table.string("name").notNullable()
    table.string("email").notNullable().unique()
  })

  await db.schema.createTable("todos", table => {
    table.increments("id")
    table.integer("owner_id").notNullable().references("id").inTable("users")
    table.string("title").notNullable()
    table.string("status").notNullable().checkIn(["open", "done"])
    table.string("created_at").notNullable()
    table.jsonb("meta").nullable()
  })

  await db.schema.createTable("comments", table => {
    table.increments("id")
    table.integer("todo_id").notNullable().references("id").inTable("todos")
    table.integer("author_id").notNullable().references("id").inTable("users")
    table.integer("parent_id").nullable().references("id").inTable("comments")
    table.string("body").notNullable()
    table.string("status").notNullable().checkIn(["approved", "pending"])
    table.string("created_at").notNullable()
  })

  await db.schema.createTable("tags", table => {
    table.string("slug").primary()
    table.string("name").notNullable()
  })

  await db.schema.createTable("comment_tags", table => {
    table
      .integer("comment_id")
      .notNullable()
      .references("id")
      .inTable("comments")
    table.string("tag_slug").notNullable().references("slug").inTable("tags")
    table.primary(["comment_id", "tag_slug"])
  })
}

/**
 * Insert rows through k, each one as its values in the order of `columns`,
 * so the fixture reads as a table
 */
const insert = <T extends TableName>(
  k: KInstance<TestModels>,
  table: T,
  columns: Fields<T>,
  rows: readonly (readonly unknown[])[]
) =>
  k.createMany(table, {
    // The values are the fixture's own, which TypeScript cannot match to
    // their columns
    data: rows.map(row =>
      Object.fromEntries(columns.map((column, index) => [column, row[index]]))
    ) as Insertable<T>[],
    fields: columns,
  })

/**
 * Add the fixture rows through k. The database numbers the rows from 1, in the
 * order below
 *
 * ```text
 * users     1 Ada, 2 Grace, 3 Linus
 * todos     1 Ada "Buy milk", 2 Ada "Write report" (done), 3 Ada "Call mom",
 *           4 Grace "Fix bug", 5 Grace "Review PR"
 * comments  on todo 1: 1 Grace, 2 Ada (reply to 1), 3 Linus (pending)
 *           on todo 3: 4 Grace
 *           on todo 4: 5 Ada, 6 Grace (reply to 5), 7 Linus (reply to 5)
 * tags      bug, question, idea
 * comment 1 question; comment 5 question, bug; comment 6 bug
 * ```
 */
const seed = async (k: KInstance<TestModels>) => {
  await insert(
    k,
    "users",
    ["name", "email"],
    [
      ["Ada", "ada@example.com"],
      ["Grace", "grace@example.com"],
      ["Linus", "linus@example.com"],
    ]
  )
  await insert(
    k,
    "todos",
    ["owner_id", "title", "status", "created_at", "meta"],
    [
      [1, "Buy milk", "open", "2026-01-01", { labels: ["home"] }],
      [1, "Write report", "done", "2026-01-02", null],
      [1, "Call mom", "open", "2026-01-03", { labels: ["family", "home"] }],
      [2, "Fix bug", "open", "2026-01-04", { labels: ["work"] }],
      [2, "Review PR", "open", "2026-01-05", null],
    ]
  )
  await insert(
    k,
    "comments",
    ["todo_id", "author_id", "parent_id", "body", "status", "created_at"],
    [
      [1, 2, null, "Oat milk?", "approved", "2026-01-01T10:00"],
      [1, 1, 1, "Yes, oat", "approved", "2026-01-01T11:00"],
      [1, 3, null, "Spam", "pending", "2026-01-01T12:00"],
      [3, 2, null, "Say hi", "approved", "2026-01-03T10:00"],
      [4, 1, null, "Which bug?", "approved", "2026-01-04T10:00"],
      [4, 2, 5, "The login one", "approved", "2026-01-04T11:00"],
      [4, 3, 5, "Fixed it", "approved", "2026-01-04T12:00"],
    ]
  )
  await insert(
    k,
    "tags",
    ["slug", "name"],
    [
      ["bug", "Bug"],
      ["question", "Question"],
      ["idea", "Idea"],
    ]
  )
  await insert(
    k,
    "comment_tags",
    ["comment_id", "tag_slug"],
    [
      [1, "question"],
      [5, "question"],
      [5, "bug"],
      [6, "bug"],
    ]
  )
}

/**
 * Build a k on fresh fixture tables, with the fixture rows unless
 * `isSeeded` is false. Destroy its `db` after the tests
 */
const buildTestK = async ({ isSeeded = true }: { isSeeded?: boolean } = {}) => {
  const db = buildKnex()

  await setupSchema(db)

  const k = buildK({ db, models: MODELS })

  if (isSeeded) await seed(k)

  return k
}

/**
 * Build the context of the fixture models on fresh fixture tables, for a test
 * of a unit below `buildK`. Destroy its `db` after the tests
 */
const buildTestContext = async ({
  isSeeded = true,
}: { isSeeded?: boolean } = {}): Promise<Context> => {
  const { db } = await buildTestK({ isSeeded })

  const dialect = getDialect(db.client)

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

export {
  buildKnex,
  buildTestContext,
  buildTestK,
  findQueryContexts,
  setupSchema,
}
