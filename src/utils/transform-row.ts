/**
 * Run a function on each column of a row that has one, eg. a table's read
 * transforms. A column without a function keeps its value
 *
 * @example
 * transformRow({ meta: JSON.parse }, { id: 1, meta: '{"labels":[]}' })
 * // => { id: 1, meta: { labels: [] } }
 */
const transformRow = (
  fns: Readonly<Record<string, (value: unknown) => unknown>>,
  row: object
): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(row).map(([column, value]) => {
      const fn = fns[column]

      return [column, fn ? fn(value) : value]
    })
  )

export { transformRow }
