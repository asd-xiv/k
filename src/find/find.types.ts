import type { Knex } from "knex"
import type { WhereClause } from "../types.js"

// ─── Include value shapes ─────────────────────────────────────────────

/** Simple include — just pick fields from the related entity */
type FieldsInclude = readonly string[]

/** Rich include — fields + optional inner where, orderBy, limit */
type QueryInclude = {
  fields: readonly string[]
  where?: Record<string, unknown>
  orderBy?: [string, "asc" | "desc"]
  limit?: number
}

type IncludeValue = FieldsInclude | QueryInclude

const checkQueryInclude = (value: IncludeValue): value is QueryInclude =>
  !Array.isArray(value) && "fields" in value

const includeFields = (value: IncludeValue): readonly string[] =>
  checkQueryInclude(value) ? value.fields : value

// ─── Shared find options ──────────────────────────────────────────────

/**
 * Base options shared by `findOne`, `getOne`, and `findMany`.
 * `findMany` extends this with `orderBy`, `limit`, and `offset`.
 */
type BaseFindOptions<
  T extends Record<string, unknown>,
  F extends keyof T,
  I extends Record<string, IncludeValue>,
> = {
  fields: F[]
  where?: WhereClause<NoInfer<T>>
  includes?: I
  trx?: Knex.Transaction
}

export { checkQueryInclude, includeFields }
export type { FieldsInclude, QueryInclude, IncludeValue, BaseFindOptions }
