/**
 * @param {import('knex').Knex} knex
 */
export const up = async knex => {
  await knex.schema.createTable("users", table => {
    table.string("id").primary()
    table.string("name").notNullable()
    table.string("email").notNullable().unique()
    table.timestamp("created_at").notNullable().defaultTo(knex.fn.now())
  })
}

/** @param {import('knex').Knex} knex */
export const down = async knex => {
  await knex.schema.dropTableIfExists("users")
}
