import { tsConfig, devConfig, commonIgnores } from "@asd14/eslint-config/ts"
import asd14Plugin from "@asd14/eslint-plugin"

const SRC_FILES = ["src/**/*.ts"]
const EXAMPLE_FILES = ["examples/**/*.ts"]
const TEST_FILES = ["src/**/*.test.ts"]
const DEV_FILES = ["eslint.config.js"]

/** @type {import("eslint").Linter.Config[]} */
export default [
  { ignores: commonIgnores },
  {
    files: [...SRC_FILES, ...EXAMPLE_FILES],
    ...tsConfig,
    plugins: {
      ...tsConfig.plugins,
      "@asd14": asd14Plugin,
    },
    rules: {
      ...tsConfig.rules,

      // Since this is a library, we trust ourselves to use `any`
      // when makes sense.
      "@typescript-eslint/no-explicit-any": "off",

      // Enforce error message pattern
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

      // Loop bounds guarantee valid indices
      "@typescript-eslint/no-non-null-assertion": "off",
    },
  },
  {
    files: [...TEST_FILES, ...DEV_FILES],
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
]
