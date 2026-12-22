import { isFunction, isPlainObject } from "@asd14/m"
import type { Knex } from "knex"

import { KValidationError } from "./k-error.ts"

type ColumnFn = (value: unknown) => unknown

/** A row as k handles it at runtime, before the public types name it */
type RuntimeRow = Record<string, unknown>

/** A relation, with each column it links by named */
type RuntimeRelation = {
  readonly isMany: boolean
  /** The related table */
  readonly table: string
  /** The column of this table the relation starts at */
  readonly sourceKey: string
  /** The column of the related table the relation ends at */
  readonly targetKey: string
  readonly junction?: {
    readonly table: string
    /** The junction column that points to this table */
    readonly sourceKey: string
    /** The junction column that points to the related table */
    readonly targetKey: string
  }
}

type RuntimeModel = {
  readonly primaryKey: string
  readonly relations: Readonly<Record<string, RuntimeRelation>>
  /** The read transform of each column, which skips `null` */
  readonly readers: Readonly<Record<string, ColumnFn>>
  /** The write transform of each column, which skips `null` */
  readonly writers: Readonly<Record<string, ColumnFn>>
}

/**
 * A knex instance, typed as `knex()` returns it. The app's instance then has
 * the type `buildK` takes, so TypeScript skips comparing two `Knex` types, a
 * check that costs ~27,000 type instantiations the first time
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the type argument `knex()` returns
type KnexInstance = Knex<any, unknown[]>

/** What each function of k runs on: a knex instance and the models */
type Context = {
  readonly db: KnexInstance
  readonly models: Readonly<Record<string, RuntimeModel>>
}

const DEFAULT_MODEL: RuntimeModel = {
  primaryKey: "id",
  relations: {},
  readers: {},
  writers: {},
}

const isPair = (input: unknown): input is [string, string] =>
  Array.isArray(input) &&
  input.length === 2 &&
  input.every(item => typeof item === "string")

const toJunction = (via: unknown): RuntimeRelation["junction"] => {
  const { table, on } = isPlainObject(via) ? via : {}

  return typeof table === "string" && isPair(on)
    ? { table, sourceKey: on[0], targetKey: on[1] }
    : undefined
}

const toRelation = (
  table: string,
  alias: string,
  relation: unknown
): RuntimeRelation => {
  const { one, many, via, on } = isPlainObject(relation) ? relation : {}
  const target = one ?? many
  const isMany = many !== undefined
  const junction = via === undefined ? undefined : toJunction(via)

  if (
    typeof target === "string" &&
    (one === undefined || many === undefined) &&
    isPair(on) &&
    (via === undefined || (isMany && junction))
  ) {
    return {
      isMany,
      table: target,
      sourceKey: on[0],
      targetKey: on[1],
      ...(junction && { junction }),
    }
  }

  throw new KValidationError(
    `@asd14/k/buildK: relation '${table}.${alias}' must be { one, on: [column, column] }, { many, on: [column, column] } or { many, via: { table, on: [column, column] }, on: [column, column] }`
  )
}

// A transform runs on a value only, so a nullable column stays SQL NULL
const skipNullish =
  (fn: ColumnFn): ColumnFn =>
  value =>
    value === null || value === undefined ? value : fn(value)

const toColumnFns = (
  table: string,
  transforms: unknown,
  dialect: string
): Pick<RuntimeModel, "readers" | "writers"> => {
  if (transforms === undefined) return { readers: {}, writers: {} }

  const columns: unknown = isFunction(transforms)
    ? transforms(dialect)
    : undefined

  if (!isPlainObject(columns)) {
    throw new KValidationError(
      `@asd14/k/buildK: transforms of '${table}' must be a function that returns an object of columns`
    )
  }

  const readers: Record<string, ColumnFn> = {}
  const writers: Record<string, ColumnFn> = {}

  for (const [column, transform] of Object.entries(columns)) {
    const { read, write } = isPlainObject(transform) ? transform : {}

    if (!isFunction(read) && !isFunction(write)) {
      throw new KValidationError(
        `@asd14/k/buildK: transform of '${table}.${column}' must be { read, write }, with a function in either`
      )
    }

    if (isFunction(read)) readers[column] = skipNullish(read)
    if (isFunction(write)) writers[column] = skipNullish(write)
  }

  return { readers, writers }
}

const toRuntimeModel = (
  table: string,
  model: unknown,
  dialect: string
): RuntimeModel => {
  if (!isPlainObject(model)) {
    throw new KValidationError(
      `@asd14/k/buildK: model of '${table}' must be an object`
    )
  }

  const { primaryKey = "id", relations = {}, transforms } = model

  if (typeof primaryKey !== "string" || !isPlainObject(relations)) {
    throw new KValidationError(
      `@asd14/k/buildK: model of '${table}' must have a string primaryKey and an object of relations`
    )
  }

  const runtimeRelations = Object.fromEntries(
    Object.entries(relations).map(([alias, relation]) => [
      alias,
      toRelation(table, alias, relation),
    ])
  )

  // A read puts a relation's rows under its name, which would replace the
  // column the rows link by
  for (const { sourceKey } of Object.values(runtimeRelations)) {
    if (Object.hasOwn(runtimeRelations, sourceKey)) {
      throw new KValidationError(
        `@asd14/k/buildK: relation '${table}.${sourceKey}' has the name of a column '${table}' links by, which a read would replace with the related rows. Rename the relation`
      )
    }
  }

  return {
    primaryKey,
    relations: runtimeRelations,
    ...toColumnFns(table, transforms, dialect),
  }
}

/**
 * Read the dialect knex was built for, eg. `"postgresql"` for `pg` or
 * `"sqlite3"` for `better-sqlite3`
 */
const getDialect = (db: KnexInstance): string => {
  const client: unknown = db.client

  if (
    typeof client === "object" &&
    client !== null &&
    "dialect" in client &&
    typeof client.dialect === "string"
  ) {
    return client.dialect
  }

  throw new KValidationError(`@asd14/k/buildK: db must be a knex instance`)
}

/** Turn the models `buildK` received into the shape each function runs on */
const toContext = ({
  db,
  models = {},
}: {
  db: KnexInstance
  models?: object
}): Context => {
  const dialect = getDialect(db)

  return {
    db,
    models: Object.fromEntries(
      Object.entries(models).map(([table, model]) => [
        table,
        toRuntimeModel(table, model, dialect),
      ])
    ),
  }
}

/** Read a table's model, or the default model of a table without one */
const readModel = (context: Context, table: string): RuntimeModel =>
  context.models[table] ?? DEFAULT_MODEL

export { readModel, toContext }
export type {
  ColumnFn,
  Context,
  KnexInstance,
  RuntimeModel,
  RuntimeRelation,
  RuntimeRow,
}
