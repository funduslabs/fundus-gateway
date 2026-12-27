/**
 * The lines of a definition member as people read them: text as it is when
 * `shouldKeepText`, anything else as indented JSON, so a type change (`"true"` to
 * `true`) shows.
 * @param value The member's value.
 * @param shouldKeepText Whether a text is shown as it is.
 * @returns The lines.
 */
export function linesOf(value: unknown, shouldKeepText = typeof value === "string"): string[] {
  if (value === undefined) return [];
  return (shouldKeepText && typeof value === "string" ? value : JSON.stringify(value, null, 2)).split("\n");
}
