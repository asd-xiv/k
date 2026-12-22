import { KValidationError } from "#self/k-error.ts"
import { formatShape } from "#self/utils/format-shape.ts"
import type { Direction, Sort } from "#self/utils/to-rank.ts"

const isDirection = (input: unknown): input is Direction =>
  input === "asc" || input === "desc"

/**
 * Turn an `orderBy` object into the sorts knex's `orderBy` takes, in the order
 * of its keys, each column named with its table
 *
 * @throws {KValidationError} On a direction other than `asc` or `desc`
 *
 * @example
 * toSorts("todos", { created_at: "desc", id: "asc" }, { fn: "findMany", name: "todos" })
 * // => [
 * //   { column: "todos.created_at", order: "desc" },
 * //   { column: "todos.id", order: "asc" },
 * // ]
 */
const toSorts = (
  table: string,
  orderBy: object = {},
  {
    fn,
    name,
  }: {
    /** The k function the caller called, for an error message */
    readonly fn: string
    /** The read the `orderBy` sorts, eg. `todos.comments`, for an error message */
    readonly name: string
  }
): Sort[] =>
  Object.entries(orderBy).map(([column, direction]) => {
    if (!isDirection(direction)) {
      throw new KValidationError(
        `@asd14/k/${fn}: '${column}' in the orderBy of '${name}' must be 'asc' or 'desc', got ${typeof direction === "string" ? `'${direction}'` : formatShape(direction)}`
      )
    }

    return { column: `${table}.${column}`, order: direction }
  })

export { toSorts }
