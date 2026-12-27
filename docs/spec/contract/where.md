# `where`

The filter of `findMany`, `findOne`, `getOne`, `count`, `exists`, `updateMany`
and `deleteMany`, and of each Include.

## Contract

Each key filters by a column, or by a Relation. A row must match every key.

```ts
await k.findMany("todos", {
  fields: ["id"],
  where: {
    status: ["open", "done"],
    created_at: { gte: "2026-01-01", lt: "2026-02-01" },
    comments: { some: { author: { name: "Linus" } } },
  },
  limit: 10,
})
```

### A column

| Value                                       | Matches                |
| :------------------------------------------ | :--------------------- |
| `5`                                         | `= 5`                  |
| `[1, 2]`                                    | `IN (1, 2)`            |
| `null`                                      | `IS NULL`              |
| `{ gt: 1 }`, `{ gte }`, `{ lt }`, `{ lte }` | `> 1`, `>=`, `<`, `<=` |
| `{ not: 5 }`                                | `<> 5`                 |
| `{ not: [1, 2] }`                           | `NOT IN (1, 2)`        |
| `{ not: null }`                             | `IS NOT NULL`          |

- An object can combine operators, eg. `{ gte: 1, lt: 5 }`
- A value is a string, number, boolean, bigint, `Date`, `Buffer` or `null`

### A Relation

Filter by a Relation's name. The filters nest to any depth:

| Value                                                   | Keeps the rows                       |
| :------------------------------------------------------ | :----------------------------------- |
| `{ comments: { some: {} } }`                            | with a comment                       |
| `{ comments: { some: { author_id: 3 } } }`              | with a comment by user 3             |
| `{ comments: { some: { author: { name: "Linus" } } } }` | with a comment by a user named Linus |
| `{ comments: { none: { author_id: 3 } } }`              | without a comment by user 3          |
| `{ comments: { none: {} } }`                            | without a comment                    |
| `{ owner: { name: "Grace" } }`                          | whose owner is Grace                 |
| `{ owner: null }`                                       | without an owner                     |

- The keys of one `some`, `none` or `one` Relation's `where` match the same
  related row
- A `many` Relation's filter always names `some` or `none`, so a reader never
  has to guess which one k checks

### Throws

| Given                                                          | Throws             |
| :------------------------------------------------------------- | :----------------- |
| a `where` that is not an object                                | `KValidationError` |
| a column set to `{}`                                           | `KValidationError` |
| a key set to `undefined`                                       | `KValidationError` |
| an operator other than `gt`, `gte`, `lt`, `lte`, `not`         | `KValidationError` |
| an object inside `not`, or inside an array                     | `KValidationError` |
| a `many` Relation set to anything but `{ some }` or `{ none }` | `KValidationError` |
| a `one` Relation set to anything but an object or `null`       | `KValidationError` |
