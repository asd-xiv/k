import type { KDialect } from "./dialect.ts"
import { limitByJoin } from "#self/utils/limit-by-join.ts"
import { limitByWindowFn } from "#self/utils/limit-by-window-fn.ts"

const postgresql: KDialect = {
  name: "postgresql",

  // A lateral join runs the query once per parent row. That is faster only
  // when an index on the link and sort columns lets each run stop after a few
  // rows. A `where` or a junction adds work to each run. For the comments of
  // one author on 1,000 todos, the lateral join takes 150 ms in total, and the
  // window function 1 ms
  pickLimitFn: ({ hasWhere, hasJunction }) =>
    hasWhere || hasJunction ? limitByWindowFn : limitByJoin,
}

export { postgresql }
