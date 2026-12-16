import { pick } from "@asd14/m"

import { attachIncludes } from "./attach-includes.ts"
import { getReadOptions, readRows } from "./read-rows.ts"
import type { Context, RuntimeRow } from "#self/context.ts"

/**
 * Read a table's rows, with its read transforms, then their includes. Each row
 * keeps only its fields and its includes
 *
 * @throws {KValidationError} On wrong options, at any depth
 */
const findRows = async (
  context: Context,
  table: string,
  options: unknown,
  { fn }: { fn: string }
): Promise<RuntimeRow[]> => {
  const readOptions = getReadOptions(table, options, { fn })
  const { fields, include = {} } = readOptions
  const rows = await attachIncludes(
    context,
    table,
    await readRows(context, table, readOptions, { fn }),
    include,
    { fn }
  )
  const keys = [...fields, ...Object.keys(include)]

  return rows.map(row => pick(keys, row))
}

export { findRows }
