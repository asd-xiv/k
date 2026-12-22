/**
 * Read and write todos with k, on an in-memory SQLite. Each feature folder
 * contains its tables, its model and its queries. Run it from the package
 * root:
 *
 * ```sh
 * node --conditions=@asd14/k/source example/src/index.ts
 * ```
 */

import { KNotFoundError } from "@asd14/k"

import { k } from "./index.db.ts"
import { findOpenTodos } from "./todos/db/find-open-todos.ts"
import { findTodosByTitle } from "./todos/db/find-todos-by-title.ts"
import { findTodosCommentedBy } from "./todos/db/find-todos-commented-by.ts"

await k.db.migrate.latest()
await k.db.seed.run()

console.log(await findOpenTodos(k, { ownerId: 1 }))
// => [
//   {
//     id: 3,
//     title: "Call mom",
//     comments: [{ body: "Say hi", author: { name: "Grace" } }],
//   },
//   {
//     id: 1,
//     title: "Buy milk",
//     comments: [
//       { body: "Spam", author: { name: "Linus" } },
//       { body: "Yes, oat", author: { name: "Ada" } },
//     ],
//   },
// ]

console.log(await findTodosCommentedBy(k, { name: "Linus" }))
// => [
//   {
//     id: 4,
//     title: "Fix bug",
//     comments: [
//       { body: "Fixed it", author: { name: "Linus" } },
//       { body: "The login one", author: { name: "Grace" } },
//       { body: "Which bug?", author: { name: "Ada" } },
//     ],
//   },
//   {
//     id: 1,
//     title: "Buy milk",
//     comments: [
//       { body: "Spam", author: { name: "Linus" } },
//       { body: "Yes, oat", author: { name: "Ada" } },
//       { body: "Oat milk?", author: { name: "Grace" } },
//     ],
//   },
// ]

console.log(await findTodosByTitle(k, { text: "bug" }))
// => [{ id: 4, title: "Fix bug", comments: [{ body: "Which bug?" }] }]

// `findOne` returns `undefined` when no row matches, `getOne` throws
console.log(await k.findOne("users", { fields: ["name"], where: { id: 9 } }))
// => undefined

try {
  await k.getOne("users", { fields: ["name"], where: { id: 9 } })
} catch (error) {
  console.log(error instanceof KNotFoundError)
  // => true
}

// Writes in one transaction: a throw undoes them all
const todo = await k.transaction(async trx => {
  const created = await trx.create("todos", {
    data: {
      owner_id: 3,
      title: "Ship k",
      status: "open",
      created_at: "2026-02-01",
      meta: null,
    },
    fields: ["id"],
  })

  await trx.create("comments", {
    data: {
      todo_id: created.id,
      author_id: 3,
      parent_id: null,
      body: "On it",
      status: "approved",
      created_at: "2026-02-01T10:00",
    },
    fields: ["id"],
  })

  return created
})

console.log(await k.count("comments", { where: { todo_id: todo.id } }))
// => 1

// A query that takes `k` first runs in a transaction too
console.log(await k.transaction(trx => findOpenTodos(trx, { ownerId: 3 })))
// => [
//   {
//     id: 6,
//     title: "Ship k",
//     comments: [{ body: "On it", author: { name: "Linus" } }],
//   },
// ]

// A short query needs no function of its own
console.log(
  await k.deleteMany("comments", { where: { author: { name: "Linus" } } })
)
// => 3

await k.db.destroy()
