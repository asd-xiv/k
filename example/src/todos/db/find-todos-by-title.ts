import type { AppK } from "../../index.db.ts"

/**
 * Find the todos whose title contains a text, each with its first comment. A
 * knex query reads the todos with a `LIKE`, then `k.include` adds their
 * comments
 */
const findTodosByTitle = async (k: AppK, { text }: { text: string }) => {
  const todos = await k
    .db("todos")
    .select("id", "title")
    .where("title", "like", `%${text}%`)

  return k.include("todos", {
    rows: todos,
    include: {
      comments: { fields: ["id", "body"], orderBy: { id: "asc" }, limit: 1 },
    },
  })
}

export { findTodosByTitle }
