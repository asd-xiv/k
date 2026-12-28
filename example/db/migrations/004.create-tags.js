/** @param {import("knex").Knex} knex */
export const up = async knex => {
  await knex.schema.createTable("tags", table => {
    table.string("slug").primary()
    table.string("name").notNullable()
  })

  await knex.schema.createTable("comment_tags", table => {
    table.increments("id")
    table
      .integer("comment_id")
      .notNullable()
      .references("id")
      .inTable("comments")
    table.string("tag_slug").notNullable().references("slug").inTable("tags")
    table.unique(["comment_id", "tag_slug"])
  })
}

/** @param {import("knex").Knex} knex */
export const down = async knex => {
  await knex.schema.dropTableIfExists("comment_tags")
  await knex.schema.dropTableIfExists("tags")
}
