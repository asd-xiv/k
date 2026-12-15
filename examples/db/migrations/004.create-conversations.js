/**
 * @param {import('knex').Knex} knex
 */
export const up = async knex => {
  await knex.schema.createTable("conversations", table => {
    table.string("id").primary()
    table.string("title").notNullable()
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now())
  })
}

/** @param {import('knex').Knex} knex */
export const down = async knex => {
  await knex.schema.dropTableIfExists("conversations")
}
