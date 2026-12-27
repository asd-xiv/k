/**
 * Format the value of a link column as a string key, so a parent row and its
 * related rows get the same key. An id read as a string, eg. a bigint from
 * node-postgres, gets the key of the same id read as a number
 *
 * @example
 * formatLinkKey(7) // => "7"
 * formatLinkKey("7") // => "7"
 * formatLinkKey(new Date(1500)) // => "1500"
 */
const formatLinkKey = (value: unknown): string => {
  // `String` leaves out the milliseconds of a date, and reads the bytes of a
  // buffer as text, so two values could get one key
  if (value instanceof Date) return String(value.getTime())
  if (value instanceof Uint8Array) return Buffer.from(value).toString("hex")

  return String(value)
}

export { formatLinkKey }
