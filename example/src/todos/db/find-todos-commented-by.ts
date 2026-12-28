import type { AppK } from "../../index.db.ts"

/**
 * Find the 10 newest todos a user commented on, by the user's name, each with
 * its 3 newest comments and their authors
 */
const findTodosCommentedBy = (k: AppK, { name }: { name: string }) =>
  k.findMany("todos", {
    fields: ["id", "title"],
    where: { comments: { some: { author: { name } } } },
    orderBy: { created_at: "desc" },
    limit: 10,
    include: {
      comments: {
        fields: ["id", "body"],
        orderBy: { created_at: "desc" },
        limit: 3,
        include: { author: { fields: ["id", "name"] } },
      },
    },
  })

export { findTodosCommentedBy }
