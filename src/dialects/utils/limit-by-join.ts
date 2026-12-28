import type { LimitPerGroupFn } from "./limit-per-group.types.ts"
import { RANK, toRank } from "./to-rank.ts"

/**
 * Keep the first `limit` rows of each group, after the first `offset`, with a
 * lateral join: it runs the query once per group, and each run stops at the
 * last row it keeps when an index has the group's rows in order. Each row keeps
 * its place in `k_rank`, and the rows come in `k_rank` order
 *
 * @example
 * // The 10 newest comments of todos 1 and 2
 * limitByJoin(db, db("comments").select("id", "todo_id"), {
 *   groupBy: "comments.todo_id",
 *   values: [1, 2],
 *   orderBy: [{ column: "comments.created_at", order: "desc" }],
 *   limit: 10,
 *   offset: 0,
 * })
 *
 * @see {@link limitByWindowFn} for a database without lateral joins, or a query
 *   that costs more to run once per group
 */
const limitByJoin: LimitPerGroupFn = (
  db,
  query,
  { groupBy, values, orderBy, limit, offset }
) => {
  // Postgres reads an array of bindings as text, and cannot compare text with
  // eg. an integer column. So the first item selects the column with `limit 0`,
  // which gives the array the column's type. That item is a `null`, which no
  // row matches. `distinct` compares the values by that type, so `1` and `"1"`
  // are one group
  const typed = query.clone().clearSelect().select(groupBy).limit(0)
  const items = [typed, ...values]
  const rows = query
    .clone()
    .select(toRank(db, { orderBy }))
    .where(groupBy, db.ref("k_group.k_value"))
    .orderBy([...orderBy])
    .offset(offset)

  if (Number.isFinite(limit)) rows.limit(limit)

  return db
    .select("k_related.*")
    .from(
      db.raw(
        `(select distinct unnest(array[${items.map(() => "?").join(", ")}])) as ??(??) cross join lateral ? as ??`,
        [...items, "k_group", "k_value", rows, "k_related"]
      )
    )
    .orderBy(RANK)
}

export { limitByJoin }
