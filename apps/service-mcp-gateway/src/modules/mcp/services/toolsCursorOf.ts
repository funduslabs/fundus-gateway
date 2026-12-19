/** The opaque cursor of the `tools/list` page after the tool `exposedName`. */
export function toolsCursorOf(exposedName: string): string {
  return Buffer.from(JSON.stringify({ after: exposedName }), "utf8").toString("base64url");
}
