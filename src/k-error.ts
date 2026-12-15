/**
 * Base error class for all @asd14/k operations.
 * Catch `KError` to handle any k error, or use subclasses for specifics.
 *
 * @example
 * ```ts
 * try {
 *   const user = await k.getOne(usersModel, { where: { id }, fields: ["id"] })
 * } catch (error) {
 *   if (error instanceof KNotFoundError) {
 *     // handle missing record
 *   }
 * }
 * ```
 */
class KError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = "KError"
  }
}

/** A `getOne`-style call found no matching record */
class KNotFoundError extends KError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = "KNotFoundError"
  }
}

/** Invalid arguments passed to a k function (missing fields, bad model, etc.) */
class KValidationError extends KError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = "KValidationError"
  }
}

export { KError, KNotFoundError, KValidationError }
