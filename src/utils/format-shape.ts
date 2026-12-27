import { type } from "@asd14/m/any-value"
import { isPlainObject } from "@asd14/m/type-guard"

/**
 * Format a value for an error message as its shape: an object as its keys and
 * the type of each value, anything else as its type. A message then shows what
 * a caller passed, without the values a log could expose, eg. an email
 *
 * @example
 * formatShape({ email: "ada@example.com", limit: 10 })
 * // => "{ email: String, limit: Number }"
 *
 * formatShape(null)
 * // => "Null"
 */
const formatShape = (value: unknown): string => {
  if (!isPlainObject(value)) return type(value)

  const keys = Object.entries(value).map(
    ([key, item]) => `${key}: ${type(item)}`
  )

  return keys.length === 0 ? "{}" : `{ ${keys.join(", ")} }`
}

export { formatShape }
