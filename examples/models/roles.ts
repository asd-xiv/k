import type { Knex } from "knex"
import type { Model } from "../../src/types.js"

// ─── Entity type ────────────────────────────────────────────────────

type Role = {
  id: string
  name: string
  created_at: string
  updated_at: string
}

// ─── Model ──────────────────────────────────────────────────────────

const rolesModel = {
  table: "roles",
  fields: ["id", "name", "created_at", "updated_at"],
} satisfies Model<Role>

// ─── Knex table augmentation ────────────────────────────────────────

type RoleInsert = Omit<Role, "created_at" | "updated_at">
type RoleUpdate = Partial<Omit<Role, "id" | "created_at">>

declare module "knex/types/tables.js" {
  interface Tables {
    roles: Knex.CompositeTableType<Role, RoleInsert, RoleUpdate>
  }
}

export { rolesModel }
export type { Role, RoleInsert, RoleUpdate }
