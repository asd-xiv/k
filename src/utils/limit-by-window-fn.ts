import type { LimitPerGroupFn } from "./limit-per-group.types.ts"
import { RANK, toRank } from "./to-rank.ts"

/**
 * Keep the first `limit` rows of each group, after the first `offset`, with a
 * window function. A subquery reads the rows of every group once, and numbers
 * them with `row_number()` in `k_rank`. The outer query filters by that number.
 * It also sorts by it, because SQL does not keep a subquery's order
 *
 * @example
 * // The 10 newest comments of todos 1 and 2
 * limitByWindowFn(db, db("comments").select("id", "todo_id"), {
 *   groupBy: "comments.todo_id",
 *   values: [1, 2],
 *   orderBy: [{ column: "comments.created_at", order: "desc" }],
 *   limit: 10,
 *   offset: 0,
 * })
 * @see {@link limitByJoin} to stop at the last row it keeps of each group, on a
 *   database with lateral joins
 *
 * @see {@link limitByJoin} for a query that stops at the last row it keeps
 */
const limitByWindowFn: LimitPerGroupFn = (
  db,
  query,
  { groupBy, values, orderBy, limit, offset }
) => {
  const ranked = query
    .clone()
    .whereIn(groupBy, values)
    .select(toRank(db, { partitionBy: groupBy, orderBy }))
  const kept = db
    .select("*")
    .from(ranked.as("k_ranked"))
    .where(RANK, ">", offset)
    .orderBy(RANK)

  return Number.isFinite(limit)
    ? kept.andWhere(RANK, "<=", offset + limit)
    : kept
}

export { limitByWindowFn }
