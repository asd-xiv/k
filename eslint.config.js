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

      // `node:test` describe/test return promises that are handled by the test runner
      "@typescript-eslint/no-floating-promises": "off",
    },
  },
  {
    files: SRC_FILES,
    ignores: [...TEST_FILES, ...TYPE_TEST_FILES],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "/(dialects|reads|writes)/(?!index\\.ts)",
              message: "Import a module of src/ through its index.ts",
            },
          ],
        },
      ],
    },
  },
  {
    files: EXAMPLE_FILES,
    rules: {
      // An example reads as a reader's script: a top-level `const` holds a
      // result, not a constant
      "@typescript-eslint/naming-convention": "off",
    },
  },
]
