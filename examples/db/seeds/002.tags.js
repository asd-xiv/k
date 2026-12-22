/**
 * Seed the tags of the comments
 *
 * @param {import("knex").Knex} knex
 */
export const seed = async knex => {
  await knex("tags").insert([
    { slug: "bug", name: "Bug" },
    { slug: "question", name: "Question" },
    { slug: "idea", name: "Idea" },
  ])

  await knex("comment_tags").insert([
    { comment_id: 1, tag_slug: "question" },
    { comment_id: 5, tag_slug: "question" },
    { comment_id: 5, tag_slug: "bug" },
    { comment_id: 6, tag_slug: "bug" },
  ])
}
