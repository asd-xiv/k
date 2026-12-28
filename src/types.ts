import type { Simplify } from "@asd14/m/types"
import type { Knex } from "knex"

import type { KDialect } from "./dialects/index.ts"

/**
 * A table declared in knex's `Tables` interface. k reads every row type from
 * there, so a table whose primary key is `id` needs no model
 *
 * @example
 * declare module "knex/types/tables.js" {
 *   interface Tables {
 *     todos: Knex.CompositeTableType<Todo, TodoInsert, Partial<TodoInsert>>
 *     users: User
 *   }
 * }
 */
// Without a `Tables` of its own, eg. in k's own build, `TableNames` is `never`
// eslint-disable-next-line @typescript-eslint/no-redundant-type-constituents
type TableName = Knex.TableNames & string

/** The row a table returns */
type Selectable<T extends TableName> = Knex.ResolveTableType<Knex.TableType<T>>

/** The data a table accepts on insert */
type Insertable<T extends TableName> = Knex.ResolveTableType<
  Knex.TableType<T>,
  "insert"
>

/**
 * The data a table accepts on update: the update type of a
 * `CompositeTableType`, else any of the row's columns, as knex's `update`
 */
type Updateable<T extends TableName> =
  Knex.TableType<T> extends Knex.CompositeTableType<unknown>
    ? Knex.ResolveTableType<Knex.TableType<T>, "update">
    : Partial<Selectable<T>>

/** An object without keys, eg. the relations of a table without a model */
// eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type
type NoKeys = Record<never, never>

/** The union of a table's column names, eg. `"id" | "title"` */
type ColumnName<T extends TableName> = keyof Selectable<T> & string

/**
 * The columns a read or a write returns, with `P`, the primary key of the
 * table, among them. Without it, TypeScript's error names the key
 */
type Fields<
  T extends TableName,
  F extends ColumnName<T>,
  P extends ColumnName<T>,
> = readonly F[] & CheckFields<T, F, P>

/** `unknown` when `F` contains the primary key, else the text of the error */
type CheckFields<T extends TableName, F, P extends ColumnName<T>> = [
  P,
] extends [never]
  ? `the model of '${T}' must name its primaryKey`
  : [P] extends [F]
    ? unknown
    : `fields must name the primary key '${P}'`

/**
 * Pick columns from a row of a table, as `Pick` does from a type
 *
 * @example
 * type Created = PickFromTable<"todos", "id" | "title">
 * // => { id: number; title: string }
 */
type PickFromTable<T extends TableName, F extends ColumnName<T>> = Simplify<
  Pick<Selectable<T>, F>
>

/**
 * Turn a column's value into what the database stores, and back. k skips
 * `null` and `undefined`, so a nullable column stays SQL `NULL`
 */
type ColumnTransform<V> = {
  /** Run on the data of `create*` and `update*`, eg. `JSON.stringify` */
  write?: (value: NonNullable<V>) => unknown

  /** Run on each row k reads, eg. `JSON.parse` */
  // A method, so a function that takes a narrower value, eg. `JSON.parse`,
  // still fits. The database decides what the column returns
  read?(value: never): NonNullable<V>
}

/** A relation to one row, eg. a comment's author. Reads as the row or `null` */
type OneRelation<S extends TableName, T extends TableName> = {
  one: T
  many?: never
  via?: never
  /** `[column of this table, column of the related table]` */
  on: readonly [ColumnName<S>, ColumnName<T>]
}

/** A relation to many rows, eg. a todo's comments. Reads as an array */
type ManyRelation<S extends TableName, T extends TableName> = {
  one?: never
  many: T
  via?: never
  /** `[column of this table, column of the related table]` */
  on: readonly [ColumnName<S>, ColumnName<T>]
}

/**
 * The table between two tables, eg. `comment_tags` between `comments` and
 * `tags`
 */
type Junction = {
  [J in TableName]: {
    table: J
    /** `[column that points to this table, column that points to the related table]` */
    on: readonly [ColumnName<J>, ColumnName<J>]
  }
}[TableName]

/**
 * A relation to many rows through a junction table, eg. a comment's tags
 * through `comment_tags`. Reads as an array
 */
type ViaRelation<S extends TableName, T extends TableName> = {
  one?: never
  many: T
  via: Junction
  /** `[column of this table, column of the related table]` */
  on: readonly [ColumnName<S>, ColumnName<T>]
}

/** A relation from a table to any table */
type Relation<S extends TableName> = {
  [T in TableName]: OneRelation<S, T> | ManyRelation<S, T> | ViaRelation<S, T>
}[TableName]

/**
 * A table's relations, transforms and primary key, as a plain object
 *
 * @example
 * const todosModel = {
 *   table: "todos",
 *   relations: {
 *     owner: { one: "users", on: ["owner_id", "id"] },
 *     comments: { many: "comments", on: ["id", "todo_id"] },
 *   },
 * } satisfies Model<"todos">
 * @see {@link Models} for the list `buildK` receives
 */
type Model<T extends TableName> = {
  /** The name of the table, a key of knex's `Tables` */
  table: T

  /**
   * The column that identifies a row. Each `fields` must name it, and `updateOne`,
   * `deleteOne` and a batched write find a row by it
   *
   * @default "id"
   */
  primaryKey?: ColumnName<T>

  /**
   * The transforms of each column, by the database's dialect. `buildK`
   * calls it with `"postgresql"` for `pg` or `"sqlite3"` for `better-sqlite3`,
   * and each `k.transaction` calls it again
   */
  transforms?: (dialect: KDialect["name"]) => {
    readonly [C in ColumnName<T>]?: ColumnTransform<Selectable<T>[C]>
  }

  /**
   * The tables this one relates to, by the name a read includes and a `where`
   * filters them by. A name must not be a column of this table
   */
  relations?: Readonly<Record<string, Relation<T>>> & {
    readonly [C in ColumnName<T>]?: never
  }
}

/**
 * The models of the tables, one per table. A table without relations,
 * transforms or a primary key other than `id` needs no model
 *
 * @example
 * const k = buildK({ db, models: [todosModel, commentsModel] })
 * @see {@link Model} to type each model. On a mistake in a list typed
 *   `Models`, TypeScript can name the columns of another table
 */
type Models = readonly { [T in TableName]: Model<T> }[TableName][]

/** `T` with one or more of its keys set, never `{}` */
type AtLeastOne<T> = {
  [K in keyof T]-?: T & Required<Pick<T, K>>
}[keyof T]

/** Filter a column by comparison, eg. `{ gt: 5 }`, or by negation */
type Operators<V> = AtLeastOne<{
  gt?: NonNullable<V>
  gte?: NonNullable<V>
  lt?: NonNullable<V>
  lte?: NonNullable<V>
  /** `<>`, `NOT IN` on an array, `IS NOT NULL` on `null` */
  not?: V | readonly NonNullable<V>[]
}>

/** `=` on a value, `IN` on an array, `IS NULL` on `null`, or operators */
type WhereValue<V> = V | readonly NonNullable<V>[] | Operators<V>

type ColumnWhere<T extends TableName> = {
  readonly [C in ColumnName<T>]?: WhereValue<Selectable<T>[C]>
}

/** A table's model, or `{}` for a table without one */
type ModelOf<
  M extends Models,
  T extends TableName,
> = T extends M[number]["table"] ? Extract<M[number], { table: T }> : NoKeys

/** A table's relations, by the name a read includes them as */
type RelationsOf<M extends Models, T extends TableName> =
  ModelOf<M, T> extends { relations: infer R } ? R : NoKeys

/** The table a relation points to */
type TargetOf<R> = R extends { one: infer T extends TableName }
  ? T
  : R extends { many: infer T extends TableName }
    ? T
    : never

/**
 * The filter of a `many` relation's rows: `{ some: where }` keeps the rows
 * with a related row that matches, `{ none: where }` the rows without one
 */
type ManyWhere<W> = { some: W; none?: never } | { none: W; some?: never }

/**
 * The filter of a relation: `some` or `none` of a `many` relation's rows, or
 * a `one` relation's row, `null` for the rows without one
 */
type RelationWhere<M extends Models, R> = R extends {
  many: infer T extends TableName
}
  ? ManyWhere<Where<M, T>>
  : Where<M, TargetOf<R>> | null

/**
 * Filter by the table's columns, and by its relations, to any depth, eg.
 * `{ comments: { some: { status: "approved" } } }`
 */
type Where<M extends Models, T extends TableName> = ColumnWhere<T> & {
  readonly [A in keyof RelationsOf<M, T>]?: RelationWhere<
    M,
    RelationsOf<M, T>[A]
  >
}

/**
 * Turn each key a `where` does not know into `never`, at every depth, so a
 * typo fails where it is. A type parameter infers the `where` as it is
 * written, which skips TypeScript's own check of unknown keys
 */
type CheckWhere<M extends Models, T extends TableName, W> = {
  [P in keyof W]: P extends keyof RelationsOf<M, T>
    ? CheckRelationWhere<M, RelationsOf<M, T>[P], W[P]>
    : P extends ColumnName<T>
      ? W[P]
      : never
}

/** `CheckWhere` of a relation's filter, inside `some` or `none` for `many` */
type CheckRelationWhere<M extends Models, R, W> = W extends object
  ? R extends { many: infer T extends TableName }
    ? {
        [Q in keyof W]: Q extends "some" | "none"
          ? CheckWhere<M, T, W[Q]>
          : never
      }
    : CheckWhere<M, TargetOf<R>, W>
  : W

/** The column that identifies a row of the table. `never` when the table has no `id` and no model with a `primaryKey` */
type PrimaryKeyOf<M extends Models, T extends TableName> = (ModelOf<
  M,
  T
> extends { primaryKey: infer P }
  ? P
  : "id") &
  ColumnName<T>

/**
 * Sort by one or more columns, eg. `{ created_at: "desc", id: "asc" }`. The
 * order of the keys is the order of the sort
 */
type OrderBy<T extends TableName> = {
  readonly [C in ColumnName<T>]?: "asc" | "desc"
}

/**
 * Turn each key an `orderBy` does not know into `never`, as `CheckWhere` does
 */
type CheckOrderBy<T extends TableName, O> = {
  [P in keyof O]: P extends ColumnName<T> ? O[P] : never
}

/** The options each read and write of k takes */
type CallOptions = {
  /**
   * A string the app picks for the call, eg. a route's name. k puts it in the
   * `queryContext.k` of each query the call sends
   */
  label?: string
}

export type {
  CallOptions,
  CheckFields,
  CheckOrderBy,
  CheckWhere,
  ColumnName,
  ColumnTransform,
  ColumnWhere,
  Fields,
  Insertable,
  Junction,
  ManyRelation,
  Model,
  Models,
  NoKeys,
  OneRelation,
  Operators,
  OrderBy,
  PickFromTable,
  PrimaryKeyOf,
  Relation,
  RelationsOf,
  Selectable,
  TableName,
  TargetOf,
  Updateable,
  ViaRelation,
  Where,
  WhereValue,
}
