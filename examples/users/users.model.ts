import type { Model } from "@asd14/k"
import type { Knex } from "knex"

type User = {
  id: number
  name: string
  email: string
}

// The database sets `id`, so an insert may leave it out
type NewUser = Omit<User, "id">

declare module "knex/types/tables.js" {
  interface Tables {
    users: Knex.CompositeTableType<User, NewUser>
  }
}

const usersModel = {
  relations: {
    todos: { many: "todos", on: ["id", "owner_id"] },
  },
} satisfies Model<"users">

export { usersModel }
export type { NewUser, User }
