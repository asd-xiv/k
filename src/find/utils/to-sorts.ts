import { KValidationError } from "#self/k-error.ts"
import { isDirection } from "#self/utils/limit-per-group.ts"
import type { Sort } from "#self/utils/limit-per-group.ts"

/**
 * Turn an `orderBy` object into the sorts knex's `orderBy` takes, in the order
 * of its keys, each column named with its table
 *
 * @throws {KValidationError} On a direction other than `asc` or `desc`
 *
 * @example
 * toSorts("todos", { created_at: "desc", id: "asc" })
 * // => [
 * //   { column: "todos.created_at", order: "desc" },
 * //   { column: "todos.id", order: "asc" },
 * // ]
 */
const toSorts = (table: string, orderBy: object = {}): Sort[] =>
  Object.entries(orderBy).map(([column, direction]) => {
    if (!isDirection(direction)) {
      throw new KValidationError(
        `@asd14/k/orderBy: '${table}.${column}' must be 'asc' or 'desc', got '${String(direction)}'`
      )
    }

    return { column: `${table}.${column}`, order: direction }
  })

export { toSorts }
