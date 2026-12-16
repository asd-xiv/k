/**
 * The rows of the README's examples
 *
 * @param {import("knex").Knex} knex
 */
export const seed = async knex => {
  await knex("comments").del()
  await knex("todos").del()
  await knex("users").del()

  await knex("users").insert([
    { id: 1, name: "Ada", email: "ada@example.com" },
    { id: 2, name: "Grace", email: "grace@example.com" },
    { id: 3, name: "Linus", email: "linus@example.com" },
  ])

  await knex("todos").insert([
    {
      id: 1,
      owner_id: 1,
      title: "Buy milk",
      status: "open",
      created_at: "2026-01-01",
      meta: JSON.stringify({ labels: ["home"] }),
    },
    {
      id: 2,
      owner_id: 1,
      title: "Write report",
      status: "done",
      created_at: "2026-01-02",
      meta: null,
    },
    {
      id: 3,
      owner_id: 1,
      title: "Call mom",
      status: "open",
      created_at: "2026-01-03",
      meta: JSON.stringify({ labels: ["family", "home"] }),
    },
    {
      id: 4,
      owner_id: 2,
      title: "Fix bug",
      status: "open",
      created_at: "2026-01-04",
      meta: JSON.stringify({ labels: ["work"] }),
    },
    {
      id: 5,
      owner_id: 2,
      title: "Review PR",
      status: "open",
      created_at: "2026-01-05",
      meta: null,
    },
  ])

  const comment = (
    id,
    todo_id,
    author_id,
    parent_id,
    body,
    status,
    created_at
  ) => ({ id, todo_id, author_id, parent_id, body, status, created_at })

  await knex("comments").insert([
    comment(1, 1, 2, null, "Oat milk?", "approved", "2026-01-01T10:00"),
    comment(2, 1, 1, 1, "Yes, oat", "approved", "2026-01-01T11:00"),
    comment(3, 1, 3, null, "Spam", "pending", "2026-01-01T12:00"),
    comment(4, 3, 2, null, "Say hi", "approved", "2026-01-03T10:00"),
    comment(5, 4, 1, null, "Which bug?", "approved", "2026-01-04T10:00"),
    comment(6, 4, 2, 5, "The login one", "approved", "2026-01-04T11:00"),
    comment(7, 4, 3, 5, "Fixed it", "approved", "2026-01-04T12:00"),
  ])
}
