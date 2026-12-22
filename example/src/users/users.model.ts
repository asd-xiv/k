import type { Model } from "@asd14/k"
import type { Knex } from "knex"

//
// User TS type, the same as the DB shape
//

type User = {
  id: number
  name: string
  email: string
}

//
// Knex Table registration, now both `k` and `knex` see the same types
//

type UserInsert = Omit<User, "id">

declare module "knex/types/tables.js" {
  interface Tables {
    users: Knex.CompositeTableType<User, UserInsert>
  }
}

//
// K's relational syntax sugar
//

const usersModel = {
  table: "users",
  relations: {
    todos: { many: "todos", on: ["id", "owner_id"] },
  },
} satisfies Model<"users">

export { usersModel }
export type { User }
