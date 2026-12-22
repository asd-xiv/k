import type { Knex } from "knex"

import { runBatches } from "./run-batches.ts"
import type { BatchOptions } from "./run-batches.ts"
import { readModel } from "#self/context.ts"
import type { Context } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"
import { applyWhere } from "#self/utils/apply-where.ts"
import type { KQueryContext } from "#self/utils/label-query.ts"
import { labelQuery } from "#self/utils/label-query.ts"
import { queryRows } from "#self/utils/query-rows.ts"

/**
 * Run a write on the query of the rows that match a `where`: once, or, with a
 * `batchSize`, once per batch of their ids, in id order. Each batch's query
 * runs on the batch's transaction, and keeps only the rows that still match.
 * k puts the call in the `queryContext.k` of the query that reads the ids, and
 * of each batch's query
 *
 * @throws {KValidationError} On an empty `where`, which would match every row
 */
const writeMatching = async <I, R>(
  context: Context,
  table: string,
  {
    fn,
    label,
    where,
    ...batchOptions
  }: Pick<KQueryContext, "fn" | "label"> & {
    where: object
  } & BatchOptions<I, R>,
  write: (query: Knex.QueryBuilder) => Promise<R>
): Promise<R[]> => {
  if (Object.keys(where).length === 0) {
    throw new KValidationError(
      `@asd14/k/${fn}: the where of '${table}' is empty, which would match every row`
    )
  }

  const { primaryKey } = readModel(context, table)
  const idColumn = `${table}.${primaryKey}`
  const match = (db: Knex, ids?: readonly Knex.Value[]) => {
    const query = labelQuery(
      applyWhere({ ...context, db }, db(table), table, where, {
        fn,
        name: table,
      }),
      { fn, table, label }
    )

    return ids === undefined ? query : query.whereIn(idColumn, ids)
  }

  if (batchOptions.batchSize === undefined) {
    return [await write(match(context.db))]
  }

  const rows = await queryRows(
    match(context.db).select(idColumn).orderBy(idColumn),
    { fn }
  )
  // The ids come from the primary key column, whose type is `I`, and a value
  // knex takes, which TypeScript cannot follow
  const ids = rows.map(row => row[primaryKey]) as (I & Knex.Value)[]

  return runBatches(context.db, ids, { fn, ...batchOptions }, (db, batch) =>
    write(match(db, batch))
  )
}

export { writeMatching }
