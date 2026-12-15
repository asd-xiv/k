import type { Knex } from "knex"

import type { Message } from "./messages.js"
import type { Role } from "./roles.js"
import type { UsersRoles } from "./users-roles.js"
import type { Model } from "../../src/types.js"

// ─── Entity type ────────────────────────────────────────────────────

type User = {
  id: string
  name: string
  email: string
  created_at: string
  updated_at: string
}

// ─── Model ──────────────────────────────────────────────────────────

const usersModel: Model<
  User,
  Record<never, never>,
  { roles: [Role, UsersRoles]; messages: Message }
> = {
  table: "users",
  fields: ["id", "name", "email", "created_at", "updated_at"],
  hasMany: {
    roles: {
      table: "roles",
      via: "users_roles",
      path: ["id", "user_id", "role_id", "id"],
    },
    messages: {
      table: "messages",
      path: ["id", "user_id"],
    },
  },
}

// ─── Knex table augmentation ────────────────────────────────────────

type UserInsert = Omit<User, "created_at" | "updated_at">
type UserUpdate = Partial<Omit<User, "id" | "created_at">>

declare module "knex/types/tables.js" {
  interface Tables {
    users: Knex.CompositeTableType<User, UserInsert, UserUpdate>
  }
}

export { usersModel }
export type { User, UserInsert, UserUpdate }
