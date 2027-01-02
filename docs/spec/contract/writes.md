# Writes

## Contract

| Function                                                          | Returns                                            |
| :---------------------------------------------------------------- | :------------------------------------------------- |
| `create(table, { data, fields })`                                 | the `fields` of the row, as the database stored it |
| `createMany(table, { data, fields, batch? })`                     | the `fields` of each row                           |
| `updateOne(table, { where: { [primaryKey]: id }, data, fields })` | the `fields` of the row                            |
| `updateMany(table, { where, data, fields, batch? })`              | the `fields` of each row                           |
| `deleteOne(table, { where: { [primaryKey]: id } })`               | nothing                                            |
| `deleteMany(table, { where, batch? })`                            | the number of rows it deleted                      |

- `data` has the insert type of the table in `create` and `createMany`, and the
  update type in `updateOne` and `updateMany`
- k writes only the keys `data` contains
- `fields` must name the primary key of the table
- The database sends back only the `fields` of each row, through `RETURNING`
- Each function takes a `label` option, see [labels.md](labels.md)

### Batches

```ts
await k.deleteMany("todos", {
  where: { status: "done" },
  batch: {
    size: 500,
    onError: (error, ids) => console.warn(error, ids),
  },
})
```

| Field                   |          | Means                                                                                                   |
| :---------------------- | :------- | :------------------------------------------------------------------------------------------------------ |
| `size`                  | required | the most rows each statement writes                                                                     |
| `onComplete(result)`    | optional | called after each Batch, with its result                                                                |
| `onError(error, items)` | optional | called when a Batch fails, with its `data` in `createMany`, or its ids in `updateMany` and `deleteMany` |

| Called on                  | `onError` | When a Batch fails                                          |
| :------------------------- | :-------- | :---------------------------------------------------------- |
| `k`                        | -         | k throws its error. The Batches before it stay saved        |
| the `trx` of a transaction | -         | k throws its error, which undoes the transaction            |
| `k`, or the `trx`          | given     | k undoes that Batch, calls `onError`, and runs the next one |

- `batch` does not start a transaction, see
  [`k.transaction`](build-k.md#ktransactioncallback-options)
- On a `trx` with `onError`, each Batch runs in a savepoint
- k waits for each callback. An error that one throws stops the write, and the
  call throws it
- A batched update or delete reads the ids of the rows that match first. Each
  Batch then writes the rows of its ids that still match `where`

### Throws

| Given                                                                                                                                                 | Throws             |
| :---------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------- |
| `updateMany` or `deleteMany` with an empty `where`                                                                                                    | `KValidationError` |
| `updateOne` or `deleteOne` with a `where` of other keys than the primary key, or a value other than a string, number, boolean, bigint, Date or Buffer | `KValidationError` |
| a `batch` with a `size` other than a positive integer                                                                                                 | `KValidationError` |
| no `fields`, or `fields` that is not an array of column names, or lacks the primary key                                                               | `KValidationError` |
| `updateOne` or `deleteOne`, and no row has the id                                                                                                     | `KNotFoundError`   |

- Each `KValidationError` throws before the first Batch
