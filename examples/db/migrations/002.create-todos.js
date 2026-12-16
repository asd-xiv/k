/** @param {import("knex").Knex} knex */
export const up = async knex => {
  await knex.schema.createTable("todos", table => {
    table.increments("id")
    table.integer("owner_id").notNullable().references("id").inTable("users")
    table.string("title").notNullable()
    table.string("status").notNullable().checkIn(["open", "done"])
    table.string("created_at").notNullable()
    table.jsonb("meta").nullable()
  })
}

/** @param {import("knex").Knex} knex */
export const down = async knex => {
  await knex.schema.dropTableIfExists("todos")
}
