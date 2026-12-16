import { readdirSync } from "node:fs"

/**
 * Each folder in `src/` is a scope, eg. `src/find/` gives `feat(find): …`, so a
 * new group of functions brings its scope with it. A commit with no scope stays
 * valid, eg. `docs: …`. A private folder, eg. `src/_test-utils/`, gives no
 * scope
 */
const FOLDER_SCOPES = readdirSync(new URL("src", import.meta.url), {
  withFileTypes: true,
})
  .filter(entry => entry.isDirectory() && !entry.name.startsWith("_"))
  .map(entry => entry.name)

/** @type {import("@commitlint/types").UserConfig} */
const config = {
  extends: ["@asd14/release-config/commitlint"],
  rules: {
    // The parts outside `src/`
    "scope-enum": [
      // commitlint types a severity as an enum, and its docs write a number
      // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-assignment
      2,
      "always",
      [...FOLDER_SCOPES, "types", "readme", "examples"],
    ],
  },
}

export default config
