import type { Context } from "#self/context.ts"
import type { TransactionBehavior } from "#self/dialects/index.ts"
import { KValidationError } from "#self/k-error.ts"
import { formatShape } from "#self/utils/format-shape.ts"

const isBehaviorOf = (
  beginStatements: Readonly<Record<TransactionBehavior, string>>,
  value: unknown
): value is TransactionBehavior =>
  typeof value === "string" && Object.hasOwn(beginStatements, value)

/**
 * Get the statement that begins a transaction with a behavior, eg.
 * `BEGIN IMMEDIATE;` for `"immediate"` on SQLite
 *
 * @throws {KValidationError} On a database without behaviors, eg. Postgres, on
 *   a behavior it does not have, and inside a transaction, where knex runs a
 *   savepoint that takes no lock
 */
const getBeginStatement = (
  { db, dialect }: Pick<Context, "db" | "dialect">,
  behavior: unknown
): string => {
  const { beginStatements } = dialect

  if (beginStatements === undefined) {
    throw new KValidationError(
      `@asd14/k/transaction: behavior is SQLite only, got it on '${dialect.name}'`
    )
  }

  if (!isBehaviorOf(beginStatements, behavior)) {
    const names = Object.keys(beginStatements).map(name => `'${name}'`)

    throw new KValidationError(
      `@asd14/k/transaction: behavior must be ${names.join(" or ")}, got ${typeof behavior === "string" ? `'${behavior}'` : formatShape(behavior)}`
    )
  }

  if (db.isTransaction === true) {
    throw new KValidationError(
      "@asd14/k/transaction: behavior begins a transaction, so a transaction inside one cannot take it: knex runs it in a savepoint"
    )
  }

  return beginStatements[behavior]
}

export { getBeginStatement }
