import { URL_PLACEHOLDER } from "../constants/URL_PLACEHOLDER.ts";

/** The names of the `{name}` placeholders of a URL pattern, in order. */
export function placeholdersOf(pattern: string): string[] {
  return [...pattern.matchAll(URL_PLACEHOLDER)].map((match) => match[1] ?? "");
}
