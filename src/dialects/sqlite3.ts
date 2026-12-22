import type { KDialect } from "./dialect.ts"
import { limitByWindowFn } from "#self/utils/limit-by-window-fn.ts"

const sqlite3: KDialect = {
  name: "sqlite3",

  // SQLite has no lateral join
  pickLimitFn: () => limitByWindowFn,
}

export { sqlite3 }
