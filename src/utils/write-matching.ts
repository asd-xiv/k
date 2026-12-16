import type { Knex } from "knex"

import { applyColumnWhere, applyWhere } from "./apply-where.ts"
import { queryRows } from "./query-rows.ts"
import { runBatches } from "./run-batches.ts"
import type { BatchOptions } from "./run-batches.ts"
import { readModel } from "#self/context.ts"
import type { Context } from "#self/context.ts"
import { KValidationError } from "#self/k-error.ts"

/**
 * Run a write on the query of the rows that match a `where`: once, or, with a
 * `batchSize`, once per batch of their ids, in id order. Each batch's query
 * runs on the batch's transaction, and keeps only the rows that still match
 *
 * @throws {KValidationError} On an empty `where`, which would match every row
 */
const writeMatching = async <I, R>(
  context: Context,
  table: string,
  {
    fn,
    where,
    ...batchOptions
  }: { fn: string; where: object } & BatchOptions<I, R>,
  write: (query: Knex.QueryBuilder) => Promise<R>
): Promise<R[]> => {
  if (Object.keys(where).length === 0) {
    throw new KValidationError(
      `@asd14/k/${fn}: where is empty, which would match every '${table}' row`
    )
  }

  const { primaryKey } = readModel(context, table)
  const idColumn = `${table}.${primaryKey}`
  const match = (db: Knex, ids?: readonly unknown[]) => {
    const query = applyWhere({ ...context, db }, db(table), table, where)

    return ids === undefined ? query : applyColumnWhere(query, idColumn, ids)
  }

  if (batchOptions.batchSize === undefined) {
    return [await write(match(context.db))]
  }

  const rows = await queryRows(
    match(context.db).select(idColumn).orderBy(idColumn)
  )
  // The ids come from the primary key column, whose type is `I`, which
  // TypeScript cannot follow
  const ids = rows.map(row => row[primaryKey]) as I[]

  return runBatches(context.db, ids, batchOptions, (db, batch) =>
    write(match(db, batch))
  )
}

export { writeMatching }
