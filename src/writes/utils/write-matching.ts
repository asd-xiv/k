import type { Knex } from "knex"

import { runBatches } from "./run-batches.ts"
import type { BatchOptions } from "./run-batches.ts"
import { getModel } from "#self/context.ts"
import type { Context } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"
import { applyWhere } from "#self/utils/apply-where.ts"
import { getWhere } from "#self/utils/get-where.ts"
import type { KQueryContext } from "#self/utils/label-query.ts"
import { queryRows } from "#self/utils/query-rows.ts"

/**
 * Run a write on the query of the rows that match a `where`: once, or, with a
 * `batch`, once per batch of their ids, in id order. Each batch's query
 * runs on the batch's transaction, and keeps only the rows that still match.
 * The write also gets the call, to label its query
 *
 * @throws {KValidationError} On a `where` that is not an object, or an empty
 *   one, which would match every row
 */
const writeMatching = async <I, R>(
  context: Context,
  table: string,
  {
    fn,
    label,
    where,
    batch,
  }: Pick<KQueryContext, "fn" | "label"> & {
    where: unknown
    batch?: BatchOptions<I, R>
  },
  write: (query: Knex.QueryBuilder, call: KQueryContext) => Promise<R>
): Promise<R[]> => {
  const filter = getWhere(where, { fn, name: table })

  if (Object.keys(filter).length === 0) {
    throw new KValidationError(
      `@asd14/k/${fn}: the where of '${table}' is empty, which would match every row`
    )
  }

  const call = { fn, table, label }
  const { primaryKey } = getModel(context, table)
  const idColumn = `${table}.${primaryKey}`
  const match = (db: Knex, ids?: readonly Knex.Value[]) => {
    const query = applyWhere({ ...context, db }, db(table), table, filter, {
      fn,
      name: table,
    })

    return ids === undefined ? query : query.whereIn(idColumn, ids)
  }

  if (batch === undefined) {
    return [await write(match(context.db), call)]
  }

  const rows = await queryRows(
    match(context.db).select(idColumn).orderBy(idColumn),
    call
  )
  // The ids come from the primary key column, whose type is `I`, and a value
  // knex takes, which TypeScript cannot follow
  const ids = rows.map(row => row[primaryKey]) as (I & Knex.Value)[]

  return runBatches(context.db, ids, { fn, batch }, (db, batchIds) =>
    write(match(db, batchIds), call)
  )
}

export { writeMatching }
