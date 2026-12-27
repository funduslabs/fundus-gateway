import type { Language } from "@fundusstack/module-sdk";

/** Seconds per unit, largest first; the first unit that fits is used. */
const UNITS = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3600],
  ["minute", 60],
] as const satisfies readonly (readonly [Intl.RelativeTimeFormatUnit, number])[];

/**
 * "3 minutes ago", "in 2 days", "gestern": the distance of `value` from `now`.
 * @param language The language of the text.
 * @param value The point in time.
 * @param now The point in time it is relative to.
 * @returns The distance as a text.
 */
export function formatRelativeTime(language: Language, value: Date, now: Date): string {
  const seconds = Math.round((value.getTime() - now.getTime()) / 1000);
  const format = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
  }
  return format.format(seconds, "second");
}
