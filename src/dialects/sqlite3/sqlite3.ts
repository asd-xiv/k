import type { KDialect } from "../types.ts"
import { limitByWindowFn } from "../utils/limit-by-window-fn.ts"

const sqlite3: KDialect = {
  name: "sqlite3",

  beginStatements: {
    deferred: "BEGIN DEFERRED;",
    immediate: "BEGIN IMMEDIATE;",
    exclusive: "BEGIN EXCLUSIVE;",
  },

  // SQLite has no lateral join
  pickLimitFn: () => limitByWindowFn,
}

export { sqlite3 }
