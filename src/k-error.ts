/**
 * The parent of each error k throws. Catch it to handle any of them, or catch
 * `KNotFoundError` or `KValidationError` for one case
 *
 * k throws a `KError` itself when the database returns what k cannot read, eg.
 * no row after an insert
 *
 * @example
 * try {
 *   await k.getOne("users", { fields: ["id", "name"], where: { id: 9 } })
 * } catch (error) {
 *   if (!(error instanceof KNotFoundError)) throw error
 * }
 */
class KError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = "KError"
  }
}

/** `getOne`, `updateOne` or `deleteOne` found no row */
class KNotFoundError extends KError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = "KNotFoundError"
  }
}

/** An option or a model is wrong, eg. an unknown relation */
class KValidationError extends KError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = "KValidationError"
  }
}

export { KError, KNotFoundError, KValidationError }
