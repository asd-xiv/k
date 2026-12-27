import { postgresql } from "./postgresql/postgresql.ts"
import { sqlite3 } from "./sqlite3/sqlite3.ts"
import type { KDialect } from "./types.ts"
import { KValidationError } from "#self/k-error.ts"

const DIALECTS: readonly KDialect[] = [postgresql, sqlite3]

/**
 * Get a dialect by its name in knex, eg. `postgresql` for the `pg` client
 *
 * @throws {KValidationError} On a database k does not support
 *
 * @example
 * getDialect("postgresql")
 * // => { name: "postgresql", pickLimitFn }
 */
const getDialect = (name: string): KDialect => {
  const dialect = DIALECTS.find(item => item.name === name)

  if (dialect === undefined) {
    throw new KValidationError(
      `@asd14/k/buildK: the dialect of db must be ${DIALECTS.map(item => `'${item.name}'`).join(" or ")}, got '${name}'`
    )
  }

  return dialect
}

export { getDialect }
