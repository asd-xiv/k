/**
 * Format the value of a primary key or a link column as a string, so a parent
 * row and its related rows get the same one
 *
 * @example
 * formatKey(7) // => "7"
 * formatKey("7") // => "7", eg. a bigint from node-postgres
 * formatKey(new Date(1500)) // => "1500"
 */
const formatKey = (value: unknown): string => {
  // `String` leaves out the milliseconds of a date, and reads the bytes of a
  // buffer as text, so two values could get one key
  if (value instanceof Date) return String(value.getTime())
  if (value instanceof Uint8Array) return Buffer.from(value).toString("hex")

  return String(value)
}

export { formatKey }
