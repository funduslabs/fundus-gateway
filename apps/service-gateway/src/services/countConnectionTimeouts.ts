import type { IConnectionTimeouts } from "../interfaces/IConnectionTimeouts.ts";

/**
 * The counter of one pool's connection timeouts, kept in memory from the start of the process.
 *
 * @returns The counter, at zero.
 */
export function countConnectionTimeouts(): IConnectionTimeouts {
  let counted = 0;
  return {
    add: () => {
      counted += 1;
    },
    count: () => counted,
  };
}
