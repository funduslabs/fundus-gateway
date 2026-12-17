import { attemptSync } from "@fundusstack/core";

/** An exposed name, the only position a `tools/list` cursor holds. */
const EXPOSED_NAME = /^[a-zA-Z0-9_-]{1,64}$/;

/** The opaque cursor of the `tools/list` page after the tool `exposedName`. */
export function toolsCursorOf(exposedName: string): string {
  return Buffer.from(JSON.stringify({ after: exposedName }), "utf8").toString("base64url");
}

/**
 * The exposed name a `tools/list` cursor continues after, or `null` when
 * it is not one `toolsCursorOf` could have written. A cursor carries no
 * secret: one made up only skips tools of the list the caller may see.
 */
export function toolsCursorPosition(cursor: unknown): string | null {
  if (typeof cursor !== "string" || cursor.length > 200) return null;
  const parsed = attemptSync((): unknown => JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
  if (!parsed.isOk) return null;
  const position = parsed.value;
  if (typeof position !== "object" || position === null || Array.isArray(position)) return null;
  const { after } = position as { readonly after?: unknown };
  if (Object.keys(position).length !== 1 || typeof after !== "string" || !EXPOSED_NAME.test(after))
    return null;
  // Only the canonical encoding, so one position has one cursor.
  return toolsCursorOf(after) === cursor ? after : null;
}
