import { attemptSync } from "@fundusstack/platform-sdk/core";

/**
 * Whether a pattern compiles as an anchored regular expression.
 *
 * @param pattern - The pattern without anchors, compiled with the `u` flag.
 * @returns `true` when the pattern compiles.
 */
export function patternCompiles(pattern: string): boolean {
  return attemptSync(() => new RegExp(`^(?:${pattern})$`, "u")).isOk;
}
