import { urlPlaceholder } from "../constants/templateConstants.ts";

/** A URL pattern with each `{name}` placeholder replaced by its value. */
export function fillPattern(pattern: string, values: Readonly<Record<string, string>>): string {
  return pattern.replaceAll(urlPlaceholder, (_placeholder, name: string) => values[name] ?? "");
}
