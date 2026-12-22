# Writes

## Contract

| Function                                                          | Returns                                            |
| :---------------------------------------------------------------- | :------------------------------------------------- |
| `create(table, { data, fields })`                                 | the `fields` of the row, as the database stored it |
| `createMany(table, { data, fields, ...batch })`                   | the `fields` of each row                           |
| `updateOne(table, { where: { [primaryKey]: id }, data, fields })` | the `fields` of the row                            |
| `updateMany(table, { where, data, fields, ...batch })`            | the `fields` of each row                           |
| `deleteOne(table, { where: { [primaryKey]: id } })`               | nothing                                            |
| `deleteMany(table, { where, ...batch })`                          | the number of rows it deleted                      |

- `data` has the insert type of the table in `create` and `createMany`, and the
  update type in `updateOne` and `updateMany`
- k writes only the keys `data` contains
- The database sends back only the `fields` of each row, through `RETURNING`
- Each function takes a `label` option, see [labels.md](labels.md)

### Batches

```ts
await k.deleteMany("todos", {
  where: { status: "done" },
  batchSize: 500,
  onBatchError: (error, ids) => console.warn(error, ids),
})
```

| Option                       | Means                                                                                                   |
| :--------------------------- | :------------------------------------------------------------------------------------------------------ |
| `batchSize`                  | the most rows each statement writes                                                                     |
| `onBatchComplete(result)`    | called after each Batch, with its result                                                                |
| `onBatchError(error, batch)` | called when a Batch fails, with its `data` in `createMany`, or its ids in `updateMany` and `deleteMany` |

| Given                          | Runs                                                                                             |
| :----------------------------- | :----------------------------------------------------------------------------------------------- |
| no `batchSize`                 | one statement                                                                                    |
| `batchSize`                    | a statement per Batch, all in one transaction: a failed Batch undoes every Batch                 |
| `batchSize` and `onBatchError` | each Batch in a transaction of its own: a failed Batch undoes only itself, and the next one runs |

- When `onBatchError` rethrows, k stops the write, and keeps the Batches that
  finished
- Inside a `k.transaction`, a Batch's own transaction is a savepoint
- A batched update or delete reads the ids of the rows that match first. Each
  Batch then writes the rows of its ids that still match `where`

### Throws

| Given                                                                                                                    | Throws             |
| :----------------------------------------------------------------------------------------------------------------------- | :----------------- |
| `updateMany` or `deleteMany` with an empty `where`                                                                       | `KValidationError` |
| `updateOne` or `deleteOne` with a `where` of other keys than the primary key, or a value other than a string or a number | `KValidationError` |
| a `batchSize` other than a positive integer                                                                              | `KValidationError` |
| no `fields`, or `fields` other than an array of at least one column name                                                 | `KValidationError` |
| `updateOne` or `deleteOne`, and no row has the id                                                                        | `KNotFoundError`   |

- Each `KValidationError` throws before the first Batch
