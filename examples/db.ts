import { buildK } from "@asd14/k"
import knex from "knex"

import { commentsModel } from "./comments/comments.model.ts"
import KNEX_CONFIG from "./db/knexfile.js"
import { tagsModel } from "./tags/tags.model.ts"
import { todosModel } from "./todos/todos.model.ts"
import { usersModel } from "./users/users.model.ts"

const models = {
  comments: commentsModel,
  tags: tagsModel,
  todos: todosModel,
  users: usersModel,
}

const db = knex(KNEX_CONFIG)
const k = buildK({ db, models })

type AppK = typeof k

export { k }
export type { AppK }
