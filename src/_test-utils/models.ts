import { commentsModel } from "../../examples/comments/comments.model.ts"
import { tagsModel } from "../../examples/tags/tags.model.ts"
import { todosModel } from "../../examples/todos/todos.model.ts"
import { usersModel } from "../../examples/users/users.model.ts"

const MODELS = {
  comments: commentsModel,
  tags: tagsModel,
  todos: todosModel,
  users: usersModel,
}

type TestModels = typeof MODELS

export { MODELS }
export type { TestModels }
