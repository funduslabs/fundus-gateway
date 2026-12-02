import type { TestEnvironment } from "./interfaces/TestEnvironment.ts";

/** The environment of this Cucumber process, set by `BeforeAll`. */
let current: TestEnvironment | undefined;

/**
 * The environment of the run, shared by every scenario: set once in
 * `BeforeAll`, cleared in `AfterAll`.
 */
export const testEnvironment = {
  /** Sets it once everything runs. */
  set: (environment: TestEnvironment): void => {
    current = environment;
  },
  /** The environment; fails before `BeforeAll` or after it failed. */
  require: (): TestEnvironment => {
    if (current === undefined) throw new Error("The test environment did not start.");
    return current;
  },
  /** Takes it out for stopping; `undefined` when it never started. */
  take: (): TestEnvironment | undefined => {
    const environment = current;
    current = undefined;
    return environment;
  },
};
