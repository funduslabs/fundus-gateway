import { urlPlaceholder } from "../constants/templateConstants.ts";

/** The names of the `{name}` placeholders of a URL pattern, in order. */
export function placeholdersOf(pattern: string): string[] {
  return [...pattern.matchAll(urlPlaceholder)].map((match) => match[1] ?? "");
}
