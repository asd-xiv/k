/**
 * @param {import('knex').Knex} knex
 */
export const seed = async knex => {
  await knex("messages").del()
  await knex("conversation_participants").del()
  await knex("conversations").del()

  await knex("conversations").insert([
    { id: "c1", title: "General" },
    { id: "c2", title: "Engineering" },
  ])

  await knex("conversation_participants").insert([
    { id: "cp1", conversation_id: "c1", user_id: "u1" },
    { id: "cp2", conversation_id: "c1", user_id: "u2" },
    { id: "cp3", conversation_id: "c2", user_id: "u1" },
    { id: "cp4", conversation_id: "c2", user_id: "u3" },
  ])

  const today = new Date().toISOString()
  const yesterday = new Date(Date.now() - 86_400_000).toISOString()

  await knex("messages").insert([
    { id: "m1", user_id: "u1", conversation_id: "c1", content: "Hello everyone!", created_at: yesterday },
    { id: "m2", user_id: "u2", conversation_id: "c1", content: "Hey Alice!", created_at: yesterday },
    { id: "m3", user_id: "u1", conversation_id: "c1", content: "How is the project going?", created_at: today },
    { id: "m4", user_id: "u3", conversation_id: "c2", content: "Deploy is green", created_at: today },
    { id: "m5", user_id: "u1", conversation_id: "c2", content: "Nice work!", created_at: today },
  ])
}
