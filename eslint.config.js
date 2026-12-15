import path from "node:path"
import { tsConfig, devConfig, getIgnorePatterns } from "@asd14/eslint-config/ts"
import asd14Plugin from "@asd14/eslint-plugin"

const GIT_IGNORE_PATTERNS = getIgnorePatterns(
  path.join(import.meta.dirname, ".gitignore")
)

const SRC_FILES = ["src/**/*.ts"]
const EXAMPLE_FILES = ["examples/**/*.ts"]
const TEST_FILES = ["src/**/*.test.ts", "src/_test-utils/**/*.ts"]
const TYPE_TEST_FILES = ["src/**/*.tst.ts"]
const DEV_FILES = ["eslint.config.js", "commitlint.config.js"]

/**
 * Ban the TypeScript syntax that emits runtime code: an enum, a namespace with
 * code, a parameter property and `import x =` / `export =`. Node 26 runs a .ts
 * file by stripping its types, and fails on this syntax. `erasableSyntaxOnly`
 * fails the typecheck too, these rules name the fix. `strict-type-checked`
 * already bans a namespace and `import x = require()`
 *
 * @type {import("eslint").Linter.RulesRecord}
 */
const ERASABLE_SYNTAX_RULES = {
  "no-restricted-syntax": [
    "error",
    {
      selector: "TSEnumDeclaration",
      message:
        "Use an `as const` object, or a union of string literals, not an enum",
    },
    {
      selector: "TSImportEqualsDeclaration",
      message: "Use `import`, not `import x =`",
    },
    {
      selector: "TSExportAssignment",
      message: "Use `export`, not `export =`",
    },
  ],
  "@typescript-eslint/parameter-properties": [
    "error",
    { prefer: "class-property" },
  ],
}

/** @type {import("eslint").Linter.Config[]} */
export default [
  { ignores: [...GIT_IGNORE_PATTERNS, "examples/db/**"] },
  {
    files: SRC_FILES,
    ...tsConfig,
    plugins: {
      ...tsConfig.plugins,
      "@asd14": asd14Plugin,
    },
    rules: {
      ...tsConfig.rules,
      ...ERASABLE_SYNTAX_RULES,

      // Enforce message pattern when throwing errors ... DX FTW!
      "@asd14/throw-argument-format": [
        "error",
        {
          "KError|KNotFoundError|KValidationError": {
            checks: [
              {
                pattern: "^@asd14/k/\\w+: .+",
                message: "Format: @asd14/k/<fn>: <description>",
              },
            ],
          },
        },
      ],
    },
  },
  {
    files: [...TEST_FILES, ...TYPE_TEST_FILES, ...DEV_FILES, ...EXAMPLE_FILES],
    ...tsConfig,
    ...devConfig,
    plugins: {
      ...tsConfig.plugins,
      "@asd14": asd14Plugin,
    },
    rules: {
      ...tsConfig.rules,
      ...devConfig.rules,
      ...ERASABLE_SYNTAX_RULES,

      // `node:test` describe/test return promises that are handled by the test runner
      "@typescript-eslint/no-floating-promises": "off",
    },
  },
]
