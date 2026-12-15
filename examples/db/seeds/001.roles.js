/**
 * @param {import('knex').Knex} knex
 */
export const seed = async knex => {
  await knex("roles").del()

  await knex("roles").insert([
    { id: "r1", name: "admin" },
    { id: "r2", name: "member" },
  ])
}
