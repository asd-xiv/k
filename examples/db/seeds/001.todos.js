/**
 * Seed the users, todos and comments of the README's examples and of k's
 * tests, in an empty database. The database numbers the rows, so the next
 * insert gets the next id
 *
 * ```text
 * users     1 Ada, 2 Grace, 3 Linus
 * todos     1 Ada "Buy milk", 2 Ada "Write report" (done), 3 Ada "Call mom",
 *           4 Grace "Fix bug", 5 Grace "Review PR"
 * comments  on todo 1: 1 Grace, 2 Ada (reply to 1), 3 Linus (pending)
 *           on todo 3: 4 Grace
 *           on todo 4: 5 Ada, 6 Grace (reply to 5), 7 Linus (reply to 5)
 * ```
 *
 * @param {import("knex").Knex} knex
 */
export const seed = async knex => {
  await knex("users").insert([
    { name: "Ada", email: "ada@example.com" },
    { name: "Grace", email: "grace@example.com" },
    { name: "Linus", email: "linus@example.com" },
  ])

  await knex("todos").insert([
    {
      owner_id: 1,
      title: "Buy milk",
      status: "open",
      created_at: "2026-01-01",
      meta: JSON.stringify({ labels: ["home"] }),
    },
    {
      owner_id: 1,
      title: "Write report",
      status: "done",
      created_at: "2026-01-02",
      meta: null,
    },
    {
      owner_id: 1,
      title: "Call mom",
      status: "open",
      created_at: "2026-01-03",
      meta: JSON.stringify({ labels: ["family", "home"] }),
    },
    {
      owner_id: 2,
      title: "Fix bug",
      status: "open",
      created_at: "2026-01-04",
      meta: JSON.stringify({ labels: ["work"] }),
    },
    {
      owner_id: 2,
      title: "Review PR",
      status: "open",
      created_at: "2026-01-05",
      meta: null,
    },
  ])

  const comment = (
    todo_id,
    author_id,
    parent_id,
    body,
    status,
    created_at
  ) => ({
    todo_id,
    author_id,
    parent_id,
    body,
    status,
    created_at,
  })

  await knex("comments").insert([
    comment(1, 2, null, "Oat milk?", "approved", "2026-01-01T10:00"),
    comment(1, 1, 1, "Yes, oat", "approved", "2026-01-01T11:00"),
    comment(1, 3, null, "Spam", "pending", "2026-01-01T12:00"),
    comment(3, 2, null, "Say hi", "approved", "2026-01-03T10:00"),
    comment(4, 1, null, "Which bug?", "approved", "2026-01-04T10:00"),
    comment(4, 2, 5, "The login one", "approved", "2026-01-04T11:00"),
    comment(4, 3, 5, "Fixed it", "approved", "2026-01-04T12:00"),
  ])
}
