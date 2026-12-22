import { limitByJoin } from "./limit-by-join.ts"
import { testLimitFn } from "#self/_test-utils/test-limit-fn.ts"

testLimitFn("utils/limit-by-join :: limitByJoin", limitByJoin)
