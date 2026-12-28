import type { Knex } from "knex"

/**
 * Check that knex sends a value to the database as written, eg. not an object of
 * operators
 *
 * @example
 * isValue(1) // => true
 * isValue(null) // => true
 * isValue({ gt: 1 }) // => false
 * isValue(undefined) // => false
 */
const isValue = (input: unknown): input is Knex.Value =>
  input === null ||
  typeof input === "string" ||
  typeof input === "number" ||
  typeof input === "boolean" ||
  typeof input === "bigint" ||
  input instanceof Date ||
  input instanceof Uint8Array

/**
 * Check that a value can name a row, as a primary key or a link column does
 *
 * @example
 * isKeyValue(1) // => true
 * isKeyValue(null) // => false
 */
const isKeyValue = (input: unknown): input is Knex.Value =>
  input !== null && isValue(input)

export { isKeyValue, isValue }
