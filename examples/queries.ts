/* eslint-disable @typescript-eslint/naming-convention */

/**
 * @asd14/k — query examples
 *
 * Each scenario shows the k call, the SQL it generates, and the
 * result shape. All includes run as separate parallel queries inside
 * one transaction — no joins, no cartesian surprises.
 */

import buildKnex from "knex"
import { buildK } from "../src/build-k.ts"
import { conversationsModel } from "./models/conversations.ts"
import { messagesModel } from "./models/messages.ts"
import { usersModel } from "./models/users.ts"

const knex = buildKnex({
  client: "better-sqlite3",
  connection: { filename: ":memory:" },
  useNullAsDefault: true,
})
const k = buildK({ db: knex })

// ─── 1. All conversations, newest first ─────────────────────────────
//
// The simplest case — fields, ordering, pagination.

const conversations = await k.findMany(conversationsModel, {
  fields: ["id", "title", "created_at"],
  orderBy: ["created_at", "desc"],
  limit: 10,
})

// SQL:
//   SELECT id, title, created_at FROM conversations
//   ORDER BY created_at DESC
//   LIMIT 10

console.log(conversations)
// [{ id: "c2", title: "Engineering", created_at: "..." },
//  { id: "c1", title: "General",     created_at: "..." }]

// ─── 2. A conversation with its participants (M:N) ──────────────────
//
// The include triggers a second query through the junction table.
// k stitches the results by conversation_id.

const withParticipants = await k.findMany(conversationsModel, {
  fields: ["id", "title"],
  where: { id: "c1" },
  includes: {
    participants: ["name", "email"],
  },
})

// SQL (parallel, one transaction):
//   1. SELECT id, title FROM conversations WHERE id = 'c1'
//   2. SELECT name, email, cp.conversation_id
//      FROM users
//      JOIN conversation_participants cp ON cp.user_id = users.id
//      WHERE cp.conversation_id IN ('c1')

console.log(withParticipants)
// [{
//   id: "c1", title: "General",
//   participants: [
//     { name: "Alice", email: "alice@example.com" },
//     { name: "Bob",   email: "bob@example.com" },
//   ]
// }]

// ─── 3. Messages with their author (N:1) ────────────────────────────
//
// N:1 works the same way — collect user_ids from the main query,
// fetch users WHERE id IN (...), stitch by user_id.

const messages = await k.findMany(messagesModel, {
  fields: ["id", "content", "created_at"],
  where: { conversation_id: "c1" },
  orderBy: ["created_at", "desc"],
  includes: {
    author: ["name"],
  },
})

// SQL:
//   1. SELECT id, content, created_at, user_id FROM messages
//      WHERE conversation_id = 'c1'
//      ORDER BY created_at DESC
//   2. SELECT id, name FROM users
//      WHERE id IN (...user_ids from step 1)

console.log(messages)
// [{ id: "m3", content: "How is the project going?",
//    author: { name: "Alice" } },
//  { id: "m2", content: "Hey Alice!",
//    author: { name: "Bob" } },
//  { id: "m1", content: "Hello everyone!",
//    author: { name: "Alice" } }]

// ─── 4. Conversations with only today's messages ────────────────────
//
// A rich include — the inner `where` filters which children get
// attached. Conversations without today's messages get `messages: []`.
//
// (Requires a "messages" relation on conversationsModel — not declared
// in models/ to keep the example focused on one-directional relations.
// Would be: { model: messagesModel, alias: "messages",
//             path: ["id", "conversation_id"] })

const today = new Date().toISOString().slice(0, 10)

const withTodayMessages = await k.findMany(conversationsModel, {
  fields: ["id", "title"],
  includes: {
    messages: {
      fields: ["id", "content", "created_at"],
      where: { created_at: { gt: today } },
      orderBy: ["created_at", "desc"],
    },
  },
})

// SQL:
//   1. SELECT id, title FROM conversations
//   2. SELECT id, content, created_at, conversation_id FROM messages
//      WHERE conversation_id IN (...ids)
//      AND created_at > '2026-03-14'
//      ORDER BY created_at DESC

console.log(withTodayMessages)
// [{ id: "c1", title: "General",
//    messages: [{ id: "m3", content: "How is the project going?", ... }] },
//  { id: "c2", title: "Engineering",
//    messages: [{ id: "m5", ... }, { id: "m4", ... }] }]

// ─── 5. Admin users who have messages today ─────────────────────────
//
// Two filters in different places:
//   - "roles.name" in the outer `where` → WHERE EXISTS subquery,
//     filters which PARENTS appear
//   - `created_at` in the include's `where` → filters which
//     CHILDREN get attached
//
// They're independent — you can filter parents by one condition
// and attach children by another.

// (Requires a "messages" relation on usersModel — would be:
//   { model: messagesModel, alias: "messages", path: ["id", "user_id"] })

const activeAdmins = await k.findMany(usersModel, {
  fields: ["id", "name"],
  where: {
    "roles.name": "admin",
    "messages.created_at": { gt: today },
  },
  includes: {
    messages: {
      fields: ["id", "content"],
      where: { created_at: { gt: today } },
    },
  },
})

// SQL:
//   1. SELECT id, name FROM users
//      WHERE EXISTS (
//        SELECT 1 FROM users_roles
//        JOIN roles ON users_roles.role_id = roles.id
//        WHERE users_roles.user_id = users.id
//        AND roles.name = 'admin'
//      )
//      AND EXISTS (
//        SELECT 1 FROM messages
//        WHERE messages.user_id = users.id
//        AND messages.created_at > '2026-03-14'
//      )
//   2. SELECT id, content, user_id FROM messages
//      WHERE user_id IN (...admin_user_ids)
//      AND created_at > '2026-03-14'

console.log(activeAdmins)
// [{ id: "u1", name: "Alice",
//    messages: [{ id: "m3", content: "How is the project going?" },
//               { id: "m5", content: "Nice work!" }] }]

// ─── 6. Send a message ──────────────────────────────────────────────

const newMessage = await k.create(messagesModel, {
  data: {
    id: "m99",
    content: "Shipped it!",
    created_at: new Date().toISOString(),
    user_id: "u1",
    conversation_id: "c2",
  },
})

console.log(newMessage)
// { id: "m99", content: "Shipped it!", ... }

// ─── 7. Archive a conversation (delete all its messages) ────────────

const deletedCount = await k.deleteMany(messagesModel, {
  where: { conversation_id: "c1" },
})

console.log(deletedCount)
// 3
