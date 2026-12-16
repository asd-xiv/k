/** @param {import("knex").Knex} knex */
export const up = async knex => {
  await knex.schema.createTable("users", table => {
    table.increments("id")
    table.string("name").notNullable()
    table.string("email").notNullable().unique()
  })
}

/** @param {import("knex").Knex} knex */
export const down = async knex => {
  await knex.schema.dropTableIfExists("users")
}
