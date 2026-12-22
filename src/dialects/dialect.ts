import { postgresql } from "./postgresql/postgresql.ts"
import { sqlite3 } from "./sqlite3/sqlite3.ts"
import type { KDialect } from "./types.ts"
import { KValidationError } from "#self/k-error.ts"

const DIALECTS: readonly KDialect[] = [postgresql, sqlite3]

/**
 * Get the dialect of a knex client, eg. `postgresql` for `pg` or `sqlite3` for
 * `better-sqlite3`
 *
 * @throws {KValidationError} On a value that is not a knex client, or on a
 *   database k does not support
 *
 * @example
 * getDialect(knex({ client: "pg" }).client)
 * // => { name: "postgresql", pickLimitFn }
 */
const getDialect = (client: unknown): KDialect => {
  if (
    typeof client !== "object" ||
    client === null ||
    !("dialect" in client) ||
    typeof client.dialect !== "string"
  ) {
    throw new KValidationError(`@asd14/k/buildK: db must be a knex instance`)
  }

  const name = client.dialect
  const dialect = DIALECTS.find(item => item.name === name)

  if (dialect === undefined) {
    throw new KValidationError(
      `@asd14/k/buildK: the dialect of db must be ${DIALECTS.map(item => `'${item.name}'`).join(" or ")}, got '${name}'`
    )
  }

  return dialect
}

export { getDialect }
