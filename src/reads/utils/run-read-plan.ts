import { distinct } from "@asd14/m/array"
import { isSomething } from "@asd14/m/type-guard"
import type { Knex } from "knex"

import { LINK } from "./to-read-plan.ts"
import type { IncludePlan, ReadLevel, ReadPlan } from "./to-read-plan.ts"
import type { RuntimeRow } from "#self/context.ts"
import { isValue } from "#self/utils/is-value.ts"
import { queryRows } from "#self/utils/query-rows.ts"

/** What an include needs to build its value in a parent row */
type IncludeShape = Pick<
  IncludePlan,
  "alias" | "sourceKey" | "isMany" | "fields" | "readers"
>

// A `null` link relates to no row
const isLinkValue = (input: unknown): input is Knex.Value =>
  input !== null && isValue(input)

/** The rows an include read, by the value each relates to, and the reads of their own includes */
type IncludeRead = Readonly<{
  include: IncludeShape
  rowsByLink: ReadonlyMap<string, readonly RuntimeRow[]>
  includeReads: readonly IncludeRead[]
}>

/**
 * Run each include's query with the values its parent rows link by, then the
 * queries of its own includes. One query per include per level
 */
const queryIncludes = (
  includes: readonly IncludePlan[],
  parents: readonly RuntimeRow[],
  { fn }: { fn: string }
): Promise<IncludeRead[]> =>
  Promise.all(
    includes.map(async include => {
      const values = distinct(
        parents.map(row => row[include.sourceKey]).filter(isLinkValue)
      )

      if (values.length === 0) {
        return { include, rowsByLink: new Map(), includeReads: [] }
      }

      const rows = await queryRows(include.toQuery(values), { fn })

      return {
        include,
        // A key's string form, so an id read as a string, eg. a bigint from
        // node-postgres, finds the same parent as one read as a number
        rowsByLink: Map.groupBy(rows, row => String(row[LINK])),
        includeReads: await queryIncludes(include.includes, rows, { fn }),
      }
    })
  )

/**
 * Build a row of the result from a row the database returned: its fields,
 * through the read transforms, then each include. A `many` include holds the
 * related rows, a `one` the first one or `null`
 *
 * @example
 * toRow({ fields: ["title"], readers: {} }, { title: "Ship", id: 1 }, [
 *   {
 *     include: { alias: "comments", sourceKey: "id", isMany: true, fields: ["body"], readers: {} },
 *     rowsByLink: new Map([["1", [{ body: "Hi", k_link: 1 }]]]),
 *     includeReads: [],
 *   },
 * ])
 * // => { title: "Ship", comments: [{ body: "Hi" }] }
 */
const toRow = (
  { fields, readers }: Pick<ReadLevel, "fields" | "readers">,
  row: RuntimeRow,
  includeReads: readonly IncludeRead[]
): RuntimeRow => {
  const fieldEntries = fields.map((field): [string, unknown] => {
    const read = readers[field]

    return [field, read ? read(row[field]) : row[field]]
  })
  const includeEntries = includeReads.map(
    ({ include, rowsByLink, includeReads: nested }): [string, unknown] => {
      const link = row[include.sourceKey]
      const related =
        (isSomething(link) ? rowsByLink.get(String(link)) : undefined) ?? []
      const rows = related.map(relatedRow => toRow(include, relatedRow, nested))

      return [include.alias, include.isMany ? rows : (rows[0] ?? null)]
    }
  )

  return Object.fromEntries([...fieldEntries, ...includeEntries])
}

/**
 * Run a read plan, and return each row with only its fields and its includes
 */
const runReadPlan = async (plan: ReadPlan): Promise<RuntimeRow[]> => {
  const rows = await queryRows(plan.query, { fn: plan.fn })
  const includeReads = await queryIncludes(plan.includes, rows, {
    fn: plan.fn,
  })

  return rows.map(row => toRow(plan, row, includeReads))
}

/**
 * Read the includes of the caller's rows, and put each under its name. Each row
 * keeps its columns as they are
 */
const runIncludePlans = async (
  includes: readonly IncludePlan[],
  rows: readonly RuntimeRow[],
  { fn }: { fn: string }
): Promise<RuntimeRow[]> => {
  const includeReads = await queryIncludes(includes, rows, { fn })

  return rows.map(row =>
    toRow({ fields: Object.keys(row), readers: {} }, row, includeReads)
  )
}

export { runIncludePlans, runReadPlan, toRow }
