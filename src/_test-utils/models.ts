import { commentsModel } from "#example/src/comments/comments.model.ts"
import { tagsModel } from "#example/src/tags/tags.model.ts"
import { todosModel } from "#example/src/todos/todos.model.ts"
import { usersModel } from "#example/src/users/users.model.ts"

const MODELS = [commentsModel, tagsModel, todosModel, usersModel]

type TestModels = typeof MODELS

export { MODELS }
export type { TestModels }
