import type { Simplify } from "@asd14/m/types"

import type {
  CheckFields,
  CheckOrderBy,
  CheckWhere,
  ColumnName,
  Fields,
  PrimaryKeyOf,
  Models,
  NoKeys,
  OrderBy,
  RelationsOf,
  Selectable,
  TableName,
  TargetOf,
  Where,
} from "#self/types.ts"

/**
 * The options of `findMany`, and of each `many` include. `findMany` infers
 * `F` and `I`, the two options its result depends on. TypeScript checks the
 * rest as written, and suggests the key a typo meant
 */
type FindManyOptions<
  M extends Models,
  T extends TableName,
  F extends ColumnName<T> = ColumnName<T>,
  I = Include<M, T>,
> = {
  fields: Fields<T, F, PrimaryKeyOf<M, T>>
  where?: Where<M, T>
  orderBy?: OrderBy<T>
  /** The most rows to read. `Infinity` reads them all */
  limit: number
  offset?: number
  include?: I
}

/** The options of `findOne` and `getOne`, typed as `findMany`'s are */
type FindOneOptions<
  M extends Models,
  T extends TableName,
  F extends ColumnName<T> = ColumnName<T>,
  I = Include<M, T>,
> = {
  fields: Fields<T, F, PrimaryKeyOf<M, T>>
  where?: Where<M, T>
  orderBy?: OrderBy<T>
  include?: I
}

/** The options of each `one` include */
type OneIncludeOptions<M extends Models, T extends TableName> = {
  fields: readonly ColumnName<T>[]
  where?: Where<M, T>
  include?: Include<M, T>
}

type IncludeOptions<M extends Models, R> = R extends {
  one: infer T extends TableName
}
  ? OneIncludeOptions<M, T>
  : R extends { many: infer T extends TableName }
    ? FindManyOptions<M, T>
    : never

/**
 * The relations to read with each row, by name. Each takes the options of a
 * read, to any depth.
 *
 * TypeScript cannot tell which relations and fields a variable typed `Include`
 * names, so only the runtime checks its primary keys. Write it with
 * `as const satisfies Include<…>` to keep every check
 */
type Include<M extends Models, T extends TableName> = {
  readonly [A in keyof RelationsOf<M, T>]?: IncludeOptions<
    M,
    RelationsOf<M, T>[A]
  >
}

type FieldsOf<O> = O extends { fields: readonly (infer F)[] } ? F : never

type IncludedOf<M extends Models, T extends TableName, O> = O extends {
  include: infer I
}
  ? {
      -readonly [A in keyof I]: A extends keyof RelationsOf<M, T>
        ? Included<M, RelationsOf<M, T>[A], I[A]>
        : never
    }
  : NoKeys

type Included<M extends Models, R, O> = R extends {
  one: infer T extends TableName
}
  ? Result<M, T, O> | null
  : R extends { many: infer T extends TableName }
    ? Result<M, T, O>[]
    : never

/** The row a read returns: its fields, then its includes */
type Result<M extends Models, T extends TableName, O> = Simplify<
  Pick<Selectable<T>, FieldsOf<O> & keyof Selectable<T>> & IncludedOf<M, T, O>
>

/**
 * The columns of `T` that the relations in `I` link by, or its primary key when
 * TypeScript cannot tell the relations: on a typo in `I`, or an `I` typed
 * `Include`. TypeScript then reports a typo where it is, and the rows only when
 * they lack the primary key
 */
type LinkKeysOf<M extends Models, T extends TableName, I> = [
  Include<M, T>,
] extends [I]
  ? PrimaryKeyOf<M, T>
  : {
      [A in keyof I & keyof RelationsOf<M, T>]: RelationsOf<M, T>[A] extends {
        on: readonly [infer S, ...unknown[]]
      }
        ? S & keyof Selectable<T>
        : never
    }[keyof I & keyof RelationsOf<M, T>]

/**
 * Turn each key an include's options do not know into `never`, at every
 * depth, so a typo fails where it is. A read infers its includes as written,
 * which skips TypeScript's own check of unknown keys
 */
type CheckIncludeOptions<
  M extends Models,
  T extends TableName,
  O,
  K extends PropertyKey,
> = {
  [P in keyof O]: P extends "where"
    ? CheckWhere<M, T, O[P]>
    : P extends "orderBy"
      ? CheckOrderBy<T, O[P]>
      : P extends "include"
        ? CheckInclude<M, T, O[P]>
        : P extends "fields"
          ? O[P] & CheckFields<T, FieldsOf<O>, PrimaryKeyOf<M, T>>
          : P extends K
            ? O[P]
            : never
}

type CheckInclude<M extends Models, T extends TableName, I> = {
  [A in keyof I]: A extends keyof RelationsOf<M, T>
    ? CheckIncludeOptions<
        M,
        TargetOf<RelationsOf<M, T>[A]>,
        I[A],
        keyof IncludeOptions<M, RelationsOf<M, T>[A]>
      >
    : never
}

export type {
  CheckInclude,
  FindManyOptions,
  FindOneOptions,
  Include,
  IncludedOf,
  LinkKeysOf,
  OneIncludeOptions,
  Result,
}
