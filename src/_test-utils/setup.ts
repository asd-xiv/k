import _buildKnex from "knex"
import type { Knex } from "knex"
import {
  categoriesModel,
  conversationParticipantsModel,
  conversationsModel,
  messagesModel,
  usersModel,
} from "./models.ts"

// The `integration-test` script sets it. Not `DATABASE_URL`, since the tests
// drop tables, and a `DATABASE_URL` set for another project would point them
// at that project's database
const TEST_DB_URL = process.env["K_TEST_DB_URL"]

/** Whether the tests run on the Postgres of `.docker/k-test-pg.yml` */
const IS_POSTGRES = TEST_DB_URL !== undefined

/**
 * Connect to the Postgres at `K_TEST_DB_URL`, else to an in-memory SQLite
 */
const buildKnex = (): Knex =>
  TEST_DB_URL === undefined
    ? _buildKnex({
        client: "better-sqlite3",
        connection: { filename: ":memory:" },
        useNullAsDefault: true,
      })
    : _buildKnex({ client: "pg", connection: TEST_DB_URL })

// Children first, so no foreign key blocks a drop
const TABLES_BY_DROP_ORDER = [
  messagesModel.table,
  conversationParticipantsModel.table,
  categoriesModel.table,
  conversationsModel.table,
  usersModel.table,
]

/**
 * Create the fixture tables. Drop them first, since every test file creates
 * them, and a Postgres keeps them between files
 */
const setupSchema = async (knex: Knex) => {
  for (const table of TABLES_BY_DROP_ORDER) {
    await knex.schema.dropTableIfExists(table)
  }

  await knex.schema.createTable(usersModel.table, table => {
    table.string("id").primary()
    table.string("name").notNullable()
    table.string("email").notNullable()
    table.string("role").notNullable()
  })

  await knex.schema.createTable(conversationsModel.table, table => {
    table.string("id").primary()
    table.string("title").notNullable()
    table.string("created_at").notNullable()
  })

  await knex.schema.createTable(conversationParticipantsModel.table, table => {
    table.string("id").primary()
    table.string("conversation_id").references("id").inTable("conversations")
    table.string("user_id").references("id").inTable("users")
    table.string("role").notNullable()
  })

  await knex.schema.createTable(messagesModel.table, table => {
    table.string("id").primary()
    table.string("conversation_id").references("id").inTable("conversations")
    table.string("user_id").references("id").inTable("users")
    table.string("content").notNullable()
    table.string("created_at").notNullable()
  })

  await knex.schema.createTable(categoriesModel.table, table => {
    table.string("id").primary()
    table.string("name").notNullable()
    table.string("parent_id").nullable().references("id").inTable("categories")
  })
}

export { IS_POSTGRES, buildKnex, setupSchema }
