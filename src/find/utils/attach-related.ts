import { groupBy, isSomething } from "@asd14/m"

type Row = Record<string, unknown>

/** The column that holds the parent key of each related row */
const LINK = "k_link"

// The link serves only to attach a row, it is not part of the row
const removeLink = ({ [LINK]: _link, ...row }: Row): Row => row

/**
 * Put each parent row's related rows under a key: an array for a `many`
 * relation, the first row or `null` for a `one`. A related row finds its
 * parent by the value in `k_link`, which it then loses
 *
 * @example
 * attachRelated(
 *   [{ id: 1 }, { id: 2 }],
 *   [{ body: "Hi", k_link: 1 }],
 *   { alias: "comments", sourceKey: "id", isMany: true }
 * )
 * // => [{ id: 1, comments: [{ body: "Hi" }] }, { id: 2, comments: [] }]
 */
const attachRelated = (
  parents: readonly Row[],
  related: readonly Row[],
  {
    alias,
    sourceKey,
    isMany,
  }: { alias: string; sourceKey: string; isMany: boolean }
): Row[] => {
  // A key's string form, so an id read as a string, eg. a bigint from
  // node-postgres, finds the same parent as one read as a number
  const relatedByLink = groupBy((row: Row) => String(row[LINK]), related)

  return parents.map(parent => {
    const key = parent[sourceKey]
    const group = isSomething(key) ? (relatedByLink[String(key)] ?? []) : []
    const rows = group.map(removeLink)

    return { ...parent, [alias]: isMany ? rows : (rows[0] ?? null) }
  })
}

export { LINK, attachRelated }
