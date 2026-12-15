/**
 * @param {import('knex').Knex} knex
 */
export const seed = async knex => {
  await knex("users_roles").del()
  await knex("users").del()

  await knex("users").insert([
    { id: "u1", name: "Alice", email: "alice@example.com" },
    { id: "u2", name: "Bob", email: "bob@example.com" },
    { id: "u3", name: "Charlie", email: "charlie@example.com" },
  ])

  await knex("users_roles").insert([
    { id: "ur1", user_id: "u1", role_id: "r1" },
    { id: "ur2", user_id: "u2", role_id: "r1" },
    { id: "ur3", user_id: "u2", role_id: "r2" },
    { id: "ur4", user_id: "u3", role_id: "r2" },
  ])
}
