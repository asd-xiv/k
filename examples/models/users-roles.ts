import type { Knex } from "knex"
import type { Model } from "../../src/types.js"

// ─── Entity type ────────────────────────────────────────────────────

type UsersRoles = {
  id: string
  user_id: string
  role_id: string
  created_at: string
  updated_at: string
}

// ─── Model (junction table — no relations of its own) ───────────────

const usersRolesModel = {
  table: "users_roles",
  fields: ["id", "user_id", "role_id", "created_at", "updated_at"],
} satisfies Model<UsersRoles>

// ─── Knex table augmentation ────────────────────────────────────────

type UsersRolesInsert = Omit<UsersRoles, "created_at" | "updated_at">
type UsersRolesUpdate = Partial<Omit<UsersRoles, "id" | "created_at">>

declare module "knex/types/tables.js" {
  interface Tables {
    users_roles: Knex.CompositeTableType<
      UsersRoles,
      UsersRolesInsert,
      UsersRolesUpdate
    >
  }
}

export { usersRolesModel }
export type { UsersRoles, UsersRolesInsert, UsersRolesUpdate }
