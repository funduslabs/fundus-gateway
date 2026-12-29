import { TOOL_CALL_TOTALS_RULES } from "../constants/TOOL_CALL_TOTALS_RULES.ts";

/** Milliseconds of a day; UTC has no other length. */
const DAY_MS = 86_400_000;

/**
 * The days whose tool-call totals may be asked for: the last finished ones,
 * UTC. `YYYY-MM-DD` sorts like the days, so they compare as text.
 *
 * @param now - The current time.
 * @returns The oldest and the newest day, both included.
 */
export function countableDaysOf(now: Date): { readonly oldest: string; readonly newest: string } {
  const dayBefore = (days: number): string =>
    new Date(now.getTime() - days * DAY_MS).toISOString().slice(0, 10);
  return { oldest: dayBefore(TOOL_CALL_TOTALS_RULES.maxDaysBack), newest: dayBefore(1) };
}
