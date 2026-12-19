import { attemptSync } from "@fundusstack/core";

/** Whether a pattern compiles as an anchored regular expression. */
export function patternCompiles(pattern: string): boolean {
  return attemptSync(() => new RegExp(`^(?:${pattern})$`, "u")).isOk;
}
