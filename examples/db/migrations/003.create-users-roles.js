/**
 * Junction table for M:N between users and roles.
 *
 * @param {import('knex').Knex} knex
 */
export const up = async knex => {
  await knex.schema.createTable("users_roles", table => {
    table.string("id").primary()
    table
      .string("user_id")
      .notNullable()
      .references("id")
      .inTable("users")
      .onDelete("CASCADE")
    table
      .string("role_id")
      .notNullable()
      .references("id")
      .inTable("roles")
      .onDelete("CASCADE")

    table.unique(["user_id", "role_id"])
  })
}

/** @param {import('knex').Knex} knex */
export const down = async knex => {
  await knex.schema.dropTableIfExists("users_roles")
}
