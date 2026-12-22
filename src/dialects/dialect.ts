import type { LimitPerGroupFn } from "#self/utils/limit-per-group.types.ts"

/** What k does differently on each database */
type KDialect = {
  /** As knex names it, eg. `"postgresql"` for `pg` */
  name: "postgresql" | "sqlite3"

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

export type { KDialect }
