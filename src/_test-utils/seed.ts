import type { Knex } from "knex"

const seedData = async (knex: Knex) => {
  await knex("users").insert([
    { id: "u1", name: "Alice", email: "alice@test.com", role: "admin" },
    { id: "u2", name: "Bob", email: "bob@test.com", role: "admin" },
    { id: "u3", name: "Charlie", email: "charlie@test.com", role: "viewer" },
  ])

  await knex("conversations").insert([
    { id: "c1", title: "General", created_at: "2025-01-01" },
    { id: "c2", title: "Random", created_at: "2025-01-02" },
  ])

  await knex("conversation_participants").insert([
    { id: "cp1", conversation_id: "c1", user_id: "u1", role: "owner" },
    { id: "cp2", conversation_id: "c1", user_id: "u2", role: "member" },
    { id: "cp3", conversation_id: "c2", user_id: "u2", role: "owner" },
    { id: "cp4", conversation_id: "c2", user_id: "u3", role: "member" },
  ])

  await knex("messages").insert([
    {
      id: "m1",
      conversation_id: "c1",
      user_id: "u1",
      content: "Hello",
      created_at: "2025-01-01T10:00",
    },
    {
      id: "m2",
      conversation_id: "c1",
      user_id: "u2",
      content: "Hi there",
      created_at: "2025-01-01T10:01",
    },
    {
      id: "m3",
      conversation_id: "c1",
      user_id: "u1",
      content: "How are you?",
      created_at: "2025-01-01T10:02",
    },
    {
      id: "m4",
      conversation_id: "c2",
      user_id: "u2",
      content: "Random thought",
      created_at: "2025-01-02T09:00",
    },
  ])

  await knex("categories").insert([
    { id: "cat1", name: "Root", parent_id: null },
    { id: "cat2", name: "Child", parent_id: "cat1" },
  ])
}
export { seedData }
