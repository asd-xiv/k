# Labels

## Contract

k puts the call that sends each query in `queryContext.k`, which knex passes to
the listeners of its `query`, `query-response` and `query-error` events:

```ts
k.db.on("query-response", (rows, { queryContext }) => {
  // queryContext.k => { fn, table, include?, label? }
})

await k.findMany("todos", {
  label: "feed/list",
  fields: ["id", "title"],
  limit: 10,
  include: {
    comments: {
      fields: ["id", "body"],
      limit: 3,
      include: { author: { fields: ["id", "name"] } },
    },
  },
})
// The `queryContext` of each of the 3 queries, in the order they start:
// { k: { fn: "findMany", table: "todos", label: "feed/list" } }
// { k: { fn: "findMany", table: "todos", include: "comments", label: "feed/list" } }
// { k: { fn: "findMany", table: "todos", include: "comments.author", label: "feed/list" } }
```

| Key       | Means                                                                      |
| :-------- | :------------------------------------------------------------------------- |
| `fn`      | the function the caller called, eg. `findMany`                             |
| `table`   | the table the call names                                                   |
| `include` | the path of the Include the query reads, eg. `comments.author`             |
| `label`   | the `label` option of the call, a string the app picks, eg. a route's name |

- `label` appears only when the call has one
- Each read and write takes a `label` option, see [reads.md](reads.md#contract)
  and [writes.md](writes.md#contract)
- k puts the call in the `queryContext` of each query of a Batch, and of the
  query that reads the ids of a batched `updateMany` or `deleteMany`
- k puts nothing in the `queryContext` of:
  - a query the app sends through `k.db`
  - a statement knex sends for a transaction, eg. `BEGIN` or `SAVEPOINT`
  - the `select 1` that checks a `k.transaction` whose callback caught a query
    error
- knex also passes the `queryContext` of each query to the app's
  `postProcessResponse`
- k never puts the call in the SQL it sends
