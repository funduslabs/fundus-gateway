/**
 * The lines of a definition member as people read them: text as it is when
 * `asText`, anything else as indented JSON, so a type change (`"true"` to
 * `true`) shows.
 * @param value The member's value.
 * @param asText Whether a text is shown as it is.
 * @returns The lines.
 */
export function linesOf(value: unknown, asText = typeof value === "string"): string[] {
  if (value === undefined) return [];
  return (asText && typeof value === "string" ? value : JSON.stringify(value, null, 2)).split("\n");
}
