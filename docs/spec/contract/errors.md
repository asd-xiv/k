# Errors

## Contract

| Error              | Thrown when                                                                                         |
| :----------------- | :-------------------------------------------------------------------------------------------------- |
| `KNotFoundError`   | `getOne`, `updateOne` or `deleteOne` finds no row                                                   |
| `KValidationError` | an option or a Model is wrong                                                                       |
| `KError`           | the database returns what k cannot read, eg. no row after an insert, or cannot commit a transaction |

- `KError` is the parent of the other two: catch it to handle any error k throws

```ts
import { KNotFoundError } from "@asd14/k"

try {
  await k.getOne("todos", { fields: ["id"], where: { id: 7 } })
} catch (error) {
  if (!(error instanceof KNotFoundError)) throw error
  // answer 404
}
```

- Each message names what failed, where, and what it accepts, see
  [the Principle](../../SPEC.md#4--complete-and-actionable-errors)
- k lets a database error through as the driver throws it, eg. a broken
  constraint
