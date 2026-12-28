import type { AppK } from "../../index.db.ts"

/**
 * Find the open todos of a user, newest first, each with its 2 newest comments
 * and their authors
 */
const findOpenTodos = (k: AppK, { ownerId }: { ownerId: number }) =>
  k.findMany("todos", {
    fields: ["id", "title"],
    where: { owner_id: ownerId, status: "open" },
    orderBy: { created_at: "desc" },
    limit: 10,
    include: {
      comments: {
        fields: ["id", "body"],
        orderBy: { created_at: "desc" },
        limit: 2,
        include: { author: { fields: ["id", "name"] } },
      },
    },
  })

export { findOpenTodos }
