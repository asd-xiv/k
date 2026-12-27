# Reads

## Contract

| Function                        | Returns                                    |
| :------------------------------ | :----------------------------------------- |
| `findMany(table, options)`      | the rows that match                        |
| `findOne(table, options)`       | the first row that matches, or `undefined` |
| `getOne(table, options)`        | the first row that matches                 |
| `include(table, rows, include)` | the rows, each with its Includes           |
| `count(table, { where? })`      | the number of rows that match              |
| `exists(table, { where })`      | whether a row matches                      |

- `count` and `exists` take a `label` option, and `include` takes it in a 4th
  argument: `include(table, rows, include, { label })`, see
  [labels.md](labels.md)

### Options

```ts
await k.findMany("todos", {
  fields: ["id", "title"],
  limit: 10,
  include: {
    owner: { fields: ["name"] },
    comments: { fields: ["body"], orderBy: { id: "desc" }, limit: 3 },
  },
})
// The result type:
// { id: number; title: string; owner: { name: string } | null; comments: { body: string }[] }[]
```

| Option    | `findMany` | `findOne`, `getOne` | a `many` Include | a `one` Include | Means                                                                       |
| :-------- | :--------- | :------------------ | :--------------- | :-------------- | :-------------------------------------------------------------------------- |
| `fields`  | required   | required            | required         | required        | the columns of each row, at least one                                       |
| `where`   | yes        | yes                 | yes              | yes             | see [where.md](where.md)                                                    |
| `orderBy` | yes        | yes                 | yes              | -               | `{ [column]: "asc" \| "desc" }`, in order of priority                       |
| `limit`   | required   | -                   | required         | -               | an integer from 0 to `Number.MAX_SAFE_INTEGER`, or `Infinity` for every row |
| `offset`  | yes        | -                   | yes              | -               | an integer from 0 to `Number.MAX_SAFE_INTEGER`                              |
| `include` | yes        | yes                 | yes              | yes             | the Includes by Relation name, each with these options                      |
| `label`   | yes        | yes                 | -                | -               | see [labels.md](labels.md)                                                  |

- Each row contains the `fields` and the Includes, nothing more. k reads the
  Link columns a Relation needs, then removes them
- A `many` Include's `limit` and `offset` count the related rows of each parent
  row, not of the whole read
- A read runs one query for its table, and one per Include, whatever the number
  of rows

### `include(table, rows, include)`

```ts
const rows = await k.db("todos").select("id", "title").where("title", "like", "%bug%")

await k.include("todos", rows, {
  comments: { fields: ["body"], orderBy: { id: "asc" }, limit: 1 },
})
// => [{ id: 4, title: "Fix bug", comments: [{ body: "Which bug?" }] }]
```

- The rows need each Relation's Link column, eg. `id` for `comments`
- k leaves the rows' own columns as the query read them, without running their
  Transforms

### Throws

| Given                                                                                                                                                | Throws             |
| :--------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------- |
| no `fields`, or `fields` other than an array of at least one column name                                                                             | `KValidationError` |
| no `limit` on `findMany` or a `many` Include                                                                                                         | `KValidationError` |
| a `limit` or an `offset` the options table above does not accept                                                                                     | `KValidationError` |
| an `orderBy` direction other than `asc` or `desc`                                                                                                    | `KValidationError` |
| an `orderBy` or an `include` that is not an object                                                                                                   | `KValidationError` |
| an `include` key that names no Relation of the table                                                                                                 | `KValidationError` |
| `include` with a row that lacks a Relation's Link column, or sets it to a value other than a string, number, boolean, bigint, Date, Buffer or `null` | `KValidationError` |
| `getOne`, and no row matches                                                                                                                         | `KNotFoundError`   |
