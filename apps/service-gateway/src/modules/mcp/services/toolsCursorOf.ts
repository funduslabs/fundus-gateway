/**
 * The opaque cursor of the `tools/list` page after the tool `exposedName`.
 *
 * @param exposedName - The exposed name of the last tool of the page before.
 * @returns The cursor, `{"after": exposedName}` as base64url JSON.
 */
export function toolsCursorOf(exposedName: string): string {
  return Buffer.from(JSON.stringify({ after: exposedName }), "utf8").toString("base64url");
}
