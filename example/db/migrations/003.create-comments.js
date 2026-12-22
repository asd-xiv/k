/** @param {import("knex").Knex} knex */
export const up = async knex => {
  await knex.schema.createTable("comments", table => {
    table.increments("id")
    table.integer("todo_id").notNullable().references("id").inTable("todos")
    table.integer("author_id").notNullable().references("id").inTable("users")
    table.integer("parent_id").nullable().references("id").inTable("comments")
    table.string("body").notNullable()
    table.string("status").notNullable().checkIn(["approved", "pending"])
    table.string("created_at").notNullable()
  })
}

/** @param {import("knex").Knex} knex */
export const down = async knex => {
  await knex.schema.dropTableIfExists("comments")
}
