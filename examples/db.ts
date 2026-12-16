import { buildK } from "@asd14/k"
import knex from "knex"

import { commentsModel } from "./comments/comments.model.ts"
import KNEX_CONFIG from "./db/knexfile.js"
import { todosModel } from "./todos/todos.model.ts"
import { usersModel } from "./users/users.model.ts"

const models = {
  comments: commentsModel,
  todos: todosModel,
  users: usersModel,
}

const k = buildK({ db: knex(KNEX_CONFIG), models })

type AppK = typeof k

export { k }
export type { AppK }
