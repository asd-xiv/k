import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const DIRNAME = dirname(fileURLToPath(import.meta.url))

/** @type {import("knex").Knex.Config} */
export default {
  client: "better-sqlite3",
  connection: { filename: ":memory:" },
  useNullAsDefault: true,
  migrations: {
    directory: join(DIRNAME, "migrations"),
    extension: "js",
  },
  seeds: {
    directory: join(DIRNAME, "seeds"),
    extension: "js",
  },
}
