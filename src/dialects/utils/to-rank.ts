import type { Knex } from "knex"

type Direction = "asc" | "desc"

/** A sort as knex's `orderBy` takes it */
type Sort = { column: string; order: Direction }

/** The column that contains each row's place in its group, from 1 */
const RANK = "k_rank"

/**
 * Number rows by their place in a sort, from 1, in a `k_rank` column. With
 * `partitionBy`, each group of rows starts again at 1
 *
 * @example
 * db("comments").select(
 *   "id",
 *   toRank(db, {
 *     partitionBy: "todo_id",
 *     orderBy: [{ column: "created_at", order: "desc" }],
 *   })
 * )
 * // select "id", row_number() over (
 * //   partition by "todo_id" order by "created_at" desc
 * // ) as "k_rank" from "comments"
 */
const toRank = (
  db: Knex,
  { partitionBy, orderBy }: { partitionBy?: string; orderBy: readonly Sort[] }
): Knex.Raw => {
  // A direction cannot be a binding, so it becomes part of the SQL text. Write
  // `asc` or `desc` here, never the caller's value: a caller without types can
  // set it to any text
  const sorts = orderBy.map(({ order }) =>
    order === "desc" ? "?? desc" : "?? asc"
  )
  const partitionSql = partitionBy === undefined ? [] : ["partition by ??"]
  const orderSql = sorts.length === 0 ? [] : [`order by ${sorts.join(", ")}`]

  return db.raw(
    `row_number() over (${[...partitionSql, ...orderSql].join(" ")}) as ??`,
    [
      ...(partitionBy === undefined ? [] : [partitionBy]),
      ...orderBy.map(({ column }) => column),
      RANK,
    ]
  )
}

export { RANK, toRank }
export type { Direction, Sort }
