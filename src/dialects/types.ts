import type { LimitPerGroupFn } from "./utils/limit-per-group.types.ts"

/**
 * How SQLite begins a transaction, as better-sqlite3 names them in
 * `.deferred()`, `.immediate()` and `.exclusive()`
 */
type TransactionBehavior = "deferred" | "immediate" | "exclusive"

/** What k does differently on each database */
type KDialect = {
  /** As knex names it, eg. `"postgresql"` for `pg` */
  name: "postgresql" | "sqlite3"

  /**
   * The statement that begins a transaction with each behavior, eg.
   * `BEGIN IMMEDIATE;` for `"immediate"`. Left out on Postgres, which has no
   * such behaviors
   */
  beginStatements?: Readonly<Record<TransactionBehavior, string>>

  /**
   * Pick how to limit the related rows of each parent row: the way that is
   * usually faster for such an include
   */
  pickLimitFn: (include: {
    /** Whether the include filters the related rows */
    hasWhere: boolean
    /** Whether the relation goes through a junction table */
    hasJunction: boolean
  }) => LimitPerGroupFn
}

export type { KDialect, TransactionBehavior }
