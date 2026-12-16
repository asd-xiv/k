import type { Simplify } from "@asd14/m/types"

import type {
  CheckOrderBy,
  CheckWhere,
  Column,
  Models,
  NoKeys,
  OrderBy,
  RelationsOf,
  Row,
  TableName,
  TargetOf,
  Where,
} from "#self/types.ts"

/**
 * The columns to read. A read names at least one: an empty array infers `F` as
 * `never`, so `fields` asks for a first column
 */
type Fields<
  T extends TableName,
  F extends Column<T> = Column<T>,
> = readonly F[] & ([F] extends [never] ? FirstField<T> : unknown)

// Ensure TypeScript blames the typo, not the whole array. A tuple,
// `[F, ...F[]]`, asks for a first column too, but TypeScript then reports a
// typo after the first column on the array
type FirstField<T extends TableName> = { readonly 0: Column<T> }

/**
 * The options of `findMany`, and of each `many` include. `findMany` infers
 * `F` and `I`, the two options its result depends on. TypeScript checks the
 * rest as written, and suggests the key a typo meant
 */
type FindManyOptions<
  M extends Models,
  T extends TableName,
  F extends Column<T> = Column<T>,
  I = Include<M, T>,
> = {
  readonly fields: Fields<T, F>
  readonly where?: Where<M, T>
  readonly orderBy?: OrderBy<T>
  /** The most rows to read. `Infinity` reads them all */
  readonly limit: number
  readonly offset?: number
  readonly include?: I
}

/** The options of `findOne` and `getOne`, typed as `findMany`'s are */
type FindOneOptions<
  M extends Models,
  T extends TableName,
  F extends Column<T> = Column<T>,
  I = Include<M, T>,
> = {
  readonly fields: Fields<T, F>
  readonly where?: Where<M, T>
  readonly orderBy?: OrderBy<T>
  readonly include?: I
}

/** The options of each `one` include */
type OneIncludeOptions<M extends Models, T extends TableName> = {
  readonly fields: Fields<T>
  readonly where?: Where<M, T>
  readonly include?: Include<M, T>
}

type IncludeOptions<M extends Models, R> = R extends {
  readonly one: infer T extends TableName
}
  ? OneIncludeOptions<M, T>
  : R extends { readonly many: infer T extends TableName }
    ? FindManyOptions<M, T>
    : never

/**
 * The relations to read with each row, by name. Each takes the options of a
 * read, to any depth
 */
type Include<M extends Models, T extends TableName> = {
  readonly [A in keyof RelationsOf<M, T>]?: IncludeOptions<
    M,
    RelationsOf<M, T>[A]
  >
}

type FieldsOf<O> = O extends { readonly fields: readonly (infer F)[] }
  ? F
  : never

type IncludedOf<M extends Models, T extends TableName, O> = O extends {
  readonly include: infer I
}
  ? {
      -readonly [A in keyof I]: A extends keyof RelationsOf<M, T>
        ? Included<M, RelationsOf<M, T>[A], I[A]>
        : never
    }
  : NoKeys

type Included<M extends Models, R, O> = R extends {
  readonly one: infer T extends TableName
}
  ? Result<M, T, O> | null
  : R extends { readonly many: infer T extends TableName }
    ? Result<M, T, O>[]
    : never

/** The row a read returns: its fields, then its includes */
type Result<M extends Models, T extends TableName, O> = Simplify<
  Pick<Row<T>, FieldsOf<O> & keyof Row<T>> & IncludedOf<M, T, O>
>

/** The columns of `T` that the relations in `I` link by */
type LinkKeysOf<M extends Models, T extends TableName, I> = {
  [A in keyof I & keyof RelationsOf<M, T>]: RelationsOf<M, T>[A] extends {
    readonly on: readonly [infer S, ...unknown[]]
  }
    ? S & keyof Row<T>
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
          ? O[P] extends readonly []
            ? FirstField<T>
            : O[P]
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
  Fields,
  FindManyOptions,
  FindOneOptions,
  Include,
  IncludedOf,
  LinkKeysOf,
  OneIncludeOptions,
  Result,
}
