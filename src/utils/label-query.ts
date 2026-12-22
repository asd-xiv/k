import type { Knex } from "knex"

import type { CallOptions } from "#self/types.ts"

/**
 * The k call that sent a query. knex passes it to the listeners of its `query`,
 * `query-response` and `query-error` events
 */
type KQueryContext = CallOptions & {
  /** The function the caller called, eg. `findMany` */
  readonly fn: string
  /** The table the call names */
  readonly table: string
  /** The path of the include the query reads, eg. `comments.author` */
  readonly include?: string
}

/**
 * Put the k call that sends a query under the `k` key of the query's
 * `queryContext`
 *
 * @example
 * labelQuery(db("todos").select("id"), {
 *   fn: "findMany",
 *   table: "todos",
 *   label: "feed/list",
 * })
 * // => the query, with the queryContext { k: { fn: "findMany", table: "todos", label: "feed/list" } }
 */
const labelQuery = (
  query: Knex.QueryBuilder,
  { fn, table, include, label }: KQueryContext
): Knex.QueryBuilder =>
  query.queryContext({
    k: {
      fn,
      table,
      ...(include === undefined ? {} : { include }),
      ...(label === undefined ? {} : { label }),
    },
  })

export { labelQuery }
export type { KQueryContext }
