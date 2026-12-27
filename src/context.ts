import { read } from "@asd14/m/object"
import { isFunction, isPlainObject } from "@asd14/m/type-guard"
import type { Knex } from "knex"

import type { KDialect } from "./dialects/index.ts"
import { KValidationError } from "./k-error.ts"
import { formatShape } from "./utils/format-shape.ts"

type ColumnFn = (value: unknown) => unknown

/** A row as k handles it at runtime, before the public types name it */
type RuntimeRow = Record<string, unknown>

/** A relation, with each column it links by named */
type RuntimeRelation = Readonly<{
  isMany: boolean
  /** The related table */
  table: string
  /** The column of this table the relation starts at */
  sourceKey: string
  /** The column of the related table the relation ends at */
  targetKey: string
  junction?: Readonly<{
    table: string
    /** The junction column that points to this table */
    sourceKey: string
    /** The junction column that points to the related table */
    targetKey: string
  }>
}>

type RuntimeModel = Readonly<{
  primaryKey: string
  relations: Readonly<Record<string, RuntimeRelation>>
  /** The read transform of each column, which skips `null` */
  readers: Readonly<Record<string, ColumnFn>>
  /** The write transform of each column, which skips `null` */
  writers: Readonly<Record<string, ColumnFn>>
}>

/**
 * A knex instance, typed as `knex()` returns it. The app's instance then has
 * the type `buildK` takes, so TypeScript skips comparing two `Knex` types, a
 * check that costs ~27,000 type instantiations the first time
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the type argument `knex()` returns
type KnexInstance = Knex<any, unknown[]>

/** What each function of k runs on: a knex instance, its dialect and the models */
type Context = Readonly<{
  db: KnexInstance
  dialect: KDialect
  models: Readonly<Record<string, RuntimeModel>>
}>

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
    const { read: reader, write: writer } = isPlainObject(transform)
      ? transform
      : {}

    if (!isFunction(reader) && !isFunction(writer)) {
      throw new KValidationError(
        `@asd14/k/buildK: transform of '${table}.${column}' must be { read, write }, with a function in either`
      )
    }

    if (isFunction(reader)) readers[column] = skipNullish(reader)
    if (isFunction(writer)) writers[column] = skipNullish(writer)
  }

  return { readers, writers }
}

/** A model as the caller wrote it, with only its table checked */
type NamedModel = Record<string, unknown> & { table: string }

const isNamedModel = (input: unknown): input is NamedModel =>
  isPlainObject(input) && typeof input["table"] === "string"

const toRuntimeModel = (
  { table, primaryKey = "id", relations = {}, transforms }: NamedModel,
  dialect: string
): RuntimeModel => {
  if (typeof primaryKey !== "string") {
    throw new KValidationError(
      `@asd14/k/buildK: model of '${table}' must have a string primaryKey`
    )
  }

  if (!isPlainObject(relations)) {
    throw new KValidationError(
      `@asd14/k/buildK: model of '${table}' must have an object of relations`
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

/** Check each model, and index them by table */
const toRuntimeModels = ({
  dialect,
  models = [],
}: {
  dialect: KDialect
  models?: unknown
}): Readonly<Record<string, RuntimeModel>> => {
  if (!Array.isArray(models)) {
    throw new KValidationError(
      `@asd14/k/buildK: the models must be an array, got ${formatShape(models)}`
    )
  }

  const runtimeModels = new Map<string, RuntimeModel>()

  for (const [index, model] of (models as unknown[]).entries()) {
    if (!isNamedModel(model)) {
      throw new KValidationError(
        `@asd14/k/buildK: models[${String(index)}] must be an object with the name of its table, eg. { table: "todos" }, got ${formatShape(model)}`
      )
    }

    if (runtimeModels.has(model.table)) {
      throw new KValidationError(
        `@asd14/k/buildK: a table must have one model, got two for '${model.table}'`
      )
    }

    runtimeModels.set(model.table, toRuntimeModel(model, dialect.name))
  }

  return Object.fromEntries(runtimeModels)
}

/** Read a table's model, or the default model of a table without one */
const readModel = (
  { models }: Pick<Context, "models">,
  table: string
): RuntimeModel => read(table, models) ?? DEFAULT_MODEL

export { readModel, toRuntimeModels }
export type {
  ColumnFn,
  Context,
  KnexInstance,
  RuntimeModel,
  RuntimeRelation,
  RuntimeRow,
}
