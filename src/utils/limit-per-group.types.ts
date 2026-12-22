import type { Knex } from "knex"

import type { Sort } from "./to-rank.ts"

/**
 * Keep the first `limit` rows of each group of a query, after the first
 * `offset`. Each row keeps its place in its group in `k_rank`, from 1, and the
 * rows come in `k_rank` order
 */
type LimitPerGroupFn = (
  db: Knex,
  query: Knex.QueryBuilder,
  options: {
    /** The column whose value names the group of a row */
    groupBy: string
    /** The groups to read */
    values: readonly Knex.Value[]
    orderBy: readonly Sort[]
    /** The most rows to keep of each group. `Infinity` keeps every row */
    limit: number
    /** The rows to skip at the start of each group */
    offset: number
  }
) => Knex.QueryBuilder

export type { LimitPerGroupFn }
