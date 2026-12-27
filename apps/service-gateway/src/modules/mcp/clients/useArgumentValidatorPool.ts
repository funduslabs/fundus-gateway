import { memoize } from "@fundusstack/platform-sdk/core";
import type { IArgumentValidatorPool } from "../interfaces/IArgumentValidatorPool.ts";

/**
 * The pool of argument validator workers (07 Code style § 7.12 (3)): no worker
 * until a validation needs one, and the counter that numbers the validations
 * and hands them to the slots in turn.
 *
 * @returns The pool of the process.
 */
export const useArgumentValidatorPool = memoize((): IArgumentValidatorPool => {
  let count = 0;
  return {
    workers: new Map(),
    nextId: () => count++,
  };
});
