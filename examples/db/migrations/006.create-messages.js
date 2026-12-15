/**
 * @param {import('knex').Knex} knex
 */
export const up = async knex => {
  await knex.schema.createTable("messages", table => {
    table.string("id").primary()
    table
      .string("user_id")
      .notNullable()
      .references("id")
      .inTable("users")
      .onDelete("CASCADE")
    table
      .string("conversation_id")
      .notNullable()
      .references("id")
      .inTable("conversations")
      .onDelete("CASCADE")
    table.text("content").notNullable()
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now())

    table.index(["conversation_id", "created_at"])
    table.index(["user_id", "created_at"])
  })
}

/** @param {import('knex').Knex} knex */
export const down = async knex => {
  await knex.schema.dropTableIfExists("messages")
}
