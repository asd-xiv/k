# @asd14/k

> Thin, typed, syntax sugar over [knex](https://knexjs.org) DB query builder.

<!-- vim-markdown-toc GFM -->

- [Install](#install)
- [Setup](#setup)
- [Models](#models)
- [Querying](#querying)
- [Batching](#batching)
- [Errors](#errors)
- [Develop](#develop)
- [Changelog](#changelog)

<!-- vim-markdown-toc -->

## Install

```bash
npm install @asd14/k knex
```

## Setup

```ts
import knex from "knex"
import { buildK } from "@asd14/k"

const k = buildK({
  db: knex({ client: "pg", connection: "..." }),
})
```

## Models

A model is a plain object declaring the table, its columns, and how it relates
to other tables. Entity types live in the generics — no runtime registry needed.

```ts
import type { Model } from "@asd14/k"

type User = { id: string; name: string; email: string; role: string }

const usersModel: Model<User> = {
  table: "users",
  fields: ["id", "name", "email", "role"],
}
```

Relations are declared in `hasOne` (belongs-to) or `hasMany` (1:N or M:N). The
`path` array describes the key-hop: `[localKey, remoteKey]` for direct FK,
`[localKey, junctionLocal, junctionRemote, remoteKey]` for M:N via a junction
table.

```ts
type Message = { id: string; user_id: string; conversation_id: string; content: string; created_at: string }
type Conversation = { id: string; title: string }
type ConversationParticipant = { id: string; conversation_id: string; user_id: string }

// message belongs to a user and a conversation
const messagesModel: Model<Message, { user: User; conversation: Conversation }> = {
  table: "messages",
  fields: ["id", "user_id", "conversation_id", "content", "created_at"],
  hasOne: {
    user: { table: "users", path: ["user_id", "id"] },
    conversation: { table: "conversations", path: ["conversation_id", "id"] },
  },
}

// conversation has many participants via a junction table, and many messages directly
const conversationsModel: Model<
  Conversation,
  Record<never, never>,
  { participants: [User, ConversationParticipant]; messages: Message }
> = {
  table: "conversations",
  fields: ["id", "title"],
  hasMany: {
    participants: {
      table: "users",
      via: "conversation_participants",
      path: ["id", "conversation_id", "user_id", "id"],
    },
    messages: { table: "messages", path: ["id", "conversation_id"] },
  },
}
```

Each model file can also augment knex's table types for type-safe raw queries:

```ts
type UserInsert = Omit<User, "created_at" | "updated_at">
type UserUpdate = Partial<Omit<User, "id" | "created_at">>

declare module "knex/types/tables.js" {
  interface Tables {
    users: Knex.CompositeTableType<User, UserInsert, UserUpdate>
  }
}
```

See [`examples/models/`](./examples/models/) for the full set.

## Querying

All includes run as **separate parallel queries** and get stitched in JS — no
joins, no column aliasing, no cartesian product surprises.

```ts
// find with filtering, ordering, pagination
const users = await k.findMany(usersModel, {
  fields: ["id", "name"],
  where: { role: "admin" },
  orderBy: ["name", "asc"],
  limit: 10,
  offset: 0,
})
// => [{ id: "u1", name: "Alice" }, { id: "u2", name: "Bob" }]
```

Includes are declared per-alias and can be a field array or a full query object
when you need inner filtering or ordering:

```ts
const conversations = await k.findMany(conversationsModel, {
  fields: ["id", "title"],
  includes: {
    // field array — select these fields from the related table
    participants: ["name", "email"],
    // query object — filter and order the related records
    messages: {
      fields: ["id", "content", "created_at"],
      where: { created_at: { gt: "2025-01-01" } },
      orderBy: ["created_at", "desc"],
    },
  },
})
// => [{ id: "c1", title: "General",
//       participants: [{ name: "Alice", email: "..." }],
//       messages: [{ id: "m3", content: "How are you?", created_at: "..." }] }]
```

The inner `where` filters which children get attached. Parents with no matching
children get an empty array — they are not excluded from the result. To exclude
parents by a related field, use a dotted key in the outer `where`. Dotted keys
generate correlated `WHERE EXISTS` subqueries:

```ts
// only return conversations that have a participant named "Alice"
const conversations = await k.findMany(conversationsModel, {
  fields: ["id", "title"],
  where: { "participants.name": "Alice" },
})
// => [{ id: "c1", title: "General" }]
```

`findMany` returns `undefined`-free arrays. `findOne` returns the first match or
`undefined`. `getOne` throws `KNotFoundError` if nothing is found — useful when
absence is an error:

```ts
const user = await k.getOne(usersModel, {
  fields: ["id", "name", "email"],
  where: { id: "u1" },
})
// => { id: "u1", name: "Alice", email: "alice@example.com" }
```

Mutations follow the same model-first pattern:

```ts
const message = await k.create(messagesModel, {
  data: { id: "m5", user_id: "u1", conversation_id: "c1", content: "Hey", created_at: "2025-06-01T09:00" },
})

const updated = await k.updateOne(usersModel, {
  id: "u1",
  data: { role: "member" },
})

await k.deleteMany(messagesModel, {
  where: { conversation_id: "c1" },
})
```

## Batching

`createMany`, `updateMany`, and `deleteMany` accept a `batchSize` to chunk
execution. `onBatchComplete` fires after each successful batch; `onBatchError`
fires on failure and lets you skip the bad batch instead of aborting:

```ts
await k.createMany(usersModel, {
  data: thousandUsers,
  batchSize: 100,
  onBatchComplete: created => console.log(`inserted ${created.length}`),
  onBatchError: (error, batch) => console.error(`batch failed: ${error.message}`, batch),
})
```

Without `batchSize` (or `batchSize: 0`), a single query is issued.

## Errors

```ts
import { KError, KNotFoundError, KValidationError } from "@asd14/k"
```

- `KError` — base class, catch-all for any k error
- `KNotFoundError` — thrown by `getOne`, `updateOne`, `deleteOne` when no record matches
- `KValidationError` — thrown when a query references an unknown include alias or dotted-where relation

```ts
try {
  await k.updateOne(usersModel, { id: "nonexistent", data: { role: "admin" } })
} catch (error) {
  if (error instanceof KNotFoundError) {
    // handle missing record
  }
}
```

## Develop

```bash
npm run lint        # eslint
npm run typecheck   # tsc --noEmit (code + tests + examples)
npm run unit-test   # node:test
npm run type-test   # tstyche
npm run coverage    # c8 --100
```

## Changelog

See the [releases section](https://github.com/asd-xiv/k/releases) for details.
