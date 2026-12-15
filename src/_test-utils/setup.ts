import _buildKnex from "knex"
import type { Knex } from "knex"
import {
  categoriesModel,
  conversationParticipantsModel,
  conversationsModel,
  messagesModel,
  usersModel,
} from "./models.js"

const buildKnex = (): Knex =>
  _buildKnex({
    client: "better-sqlite3",
    connection: { filename: ":memory:" },
    useNullAsDefault: true,
  })

const setupSchema = async (knex: Knex) => {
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

export { buildKnex, setupSchema }
