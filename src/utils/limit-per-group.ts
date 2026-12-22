import type { Knex } from "knex"

import { KValidationError } from "#self/k-error.ts"
import { formatShape } from "#self/utils/format-shape.ts"

type Direction = "asc" | "desc"

/** A sort as knex's `orderBy` takes it */
type Sort = { readonly column: string; readonly order: Direction }

/** The column that holds each row's place in its group, from 1 */
const RANK = "k_rank"

const isDirection = (input: unknown): input is Direction =>
  input === "asc" || input === "desc"

/**
 * Keep the first `limit` rows of each group, after the first `offset`, in one
 * query: it numbers the rows of each group with `row_number()`, in a subquery,
 * then filters by that number. Each row keeps its number in `k_rank`, and the
 * rows come in `k_rank` order, since SQL does not keep a subquery's order
 *
 * @throws {KValidationError} On a direction other than `asc` or `desc`
 *
 * @example
 * // The 10 newest comments of each todo
 * limitPerGroup(db, db("comments").select("id", "todo_id"), {
 *   fn: "findMany",
 *   groupBy: "comments.todo_id",
 *   orderBy: [{ column: "comments.created_at", order: "desc" }],
 *   limit: 10,
 *   offset: 0,
 * })
 */
const limitPerGroup = (
  db: Knex,
  query: Knex.QueryBuilder,
  {
    fn,
    groupBy,
    orderBy,
    limit,
    offset,
  }: {
    fn: string
    groupBy: string
    orderBy: readonly Sort[]
    limit: number
    offset: number
  }
): Knex.QueryBuilder => {
  // The direction goes into the SQL as it is, so only `asc` or `desc` pass,
  // even from a caller without types
  const sorts = orderBy.map(
    ({ column, order }: { column: string; order: unknown }) => {
      if (!isDirection(order)) {
        throw new KValidationError(
          `@asd14/k/${fn}: '${column}' in the orderBy must be 'asc' or 'desc', got ${typeof order === "string" ? `'${order}'` : formatShape(order)}`
        )
      }

      return `?? ${order}`
    }
  )
  const orderSql = sorts.length === 0 ? "" : ` order by ${sorts.join(", ")}`

  query.select(
    db.raw(`row_number() over (partition by ??${orderSql}) as ??`, [
      groupBy,
      ...orderBy.map(({ column }) => column),
      RANK,
    ])
  )

  const ranked = db
    .select("*")
    .from(query.as("k_ranked"))
    .where(RANK, ">", offset)
    .orderBy(RANK)

  return Number.isFinite(limit)
    ? ranked.andWhere(RANK, "<=", offset + limit)
    : ranked
}

export { RANK, isDirection, limitPerGroup }
export type { Direction, Sort }
