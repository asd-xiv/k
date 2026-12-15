/**
 * Junction table for M:N between conversations and users.
 *
 * @param {import('knex').Knex} knex
 */
export const up = async knex => {
  await knex.schema.createTable("conversation_participants", table => {
    table.string("id").primary()
    table
      .string("conversation_id")
      .notNullable()
      .references("id")
      .inTable("conversations")
      .onDelete("CASCADE")
    table
      .string("user_id")
      .notNullable()
      .references("id")
      .inTable("users")
      .onDelete("CASCADE")
    table.timestamp("joined_at").notNullable().defaultTo(knex.fn.now())

    table.unique(["conversation_id", "user_id"])
  })
}

/** @param {import('knex').Knex} knex */
export const down = async knex => {
  await knex.schema.dropTableIfExists("conversation_participants")
}
