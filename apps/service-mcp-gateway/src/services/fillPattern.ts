import { URL_PLACEHOLDER } from "../constants/URL_PLACEHOLDER.ts";

/** A URL pattern with each `{name}` placeholder replaced by its value. */
export function fillPattern(pattern: string, values: Readonly<Record<string, string>>): string {
  return pattern.replaceAll(URL_PLACEHOLDER, (_placeholder, name: string) => values[name] ?? "");
}
