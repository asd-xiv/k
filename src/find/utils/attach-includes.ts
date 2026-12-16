import { distinct, isSomething, pick } from "@asd14/m"

import { LINK, attachRelated } from "./attach-related.ts"
import { getReadOptions, getRelation, readRows } from "./read-rows.ts"
import type { Context, RuntimeRow } from "#self/context.ts"

/**
 * Read the includes of rows, one query per relation per level, and put each
 * under its name. Each related row keeps only its fields and its includes
 *
 * @throws {KValidationError} On a relation the table's model lacks, or on
 *   wrong options of an include
 */
const attachIncludes = async (
  context: Context,
  table: string,
  rows: readonly RuntimeRow[],
  include: object = {},
  { fn }: { fn: string }
): Promise<RuntimeRow[]> => {
  const reads = await Promise.all(
    Object.entries(include).map(async ([alias, options]) => {
      const relation = getRelation(context, table, alias, { fn })
      const values = distinct(
        rows.map(row => row[relation.sourceKey]).filter(isSomething)
      )

      if (values.length === 0) return { alias, relation, related: [] }

      const readOptions = getReadOptions(relation.table, options, { fn })
      const { fields, include: nested = {} } = readOptions
      const related = await attachIncludes(
        context,
        relation.table,
        await readRows(context, relation.table, readOptions, {
          fn,
          link: { relation, values },
        }),
        nested,
        { fn }
      )
      const keys = [...fields, ...Object.keys(nested), LINK]

      return { alias, relation, related: related.map(row => pick(keys, row)) }
    })
  )

  return reads.reduce(
    (parents, { alias, relation, related }) =>
      attachRelated(parents, related, {
        alias,
        sourceKey: relation.sourceKey,
        isMany: relation.isMany,
      }),
    [...rows]
  )
}

export { attachIncludes }
