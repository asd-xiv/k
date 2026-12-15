/**
 * @param {import('knex').Knex} knex
 */
export const up = async knex => {
  await knex.schema.createTable("roles", table => {
    table.string("id").primary()
    table.string("name").notNullable().unique()
  })
}

/** @param {import('knex').Knex} knex */
export const down = async knex => {
  await knex.schema.dropTableIfExists("roles")
}
