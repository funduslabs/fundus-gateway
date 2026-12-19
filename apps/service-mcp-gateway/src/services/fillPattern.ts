import { URL_PLACEHOLDER } from "../constants/URL_PLACEHOLDER.ts";

/**
 * A URL pattern with each `{name}` placeholder replaced by its value.
 *
 * @param pattern - The URL pattern with `{name}` placeholders.
 * @param values - The value of each placeholder by name.
 * @returns The URL; a placeholder without a value becomes empty.
 */
export function fillPattern(pattern: string, values: Readonly<Record<string, string>>): string {
  return pattern.replaceAll(URL_PLACEHOLDER, (_placeholder, name: string) => values[name] ?? "");
}
