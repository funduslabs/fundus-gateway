import { attemptSync } from "@fundusstack/platform-sdk/core";
import { toolsCursorOf } from "./toolsCursorOf.ts";

/** An exposed name, the only position a `tools/list` cursor holds. */
const EXPOSED_NAME = /^[a-zA-Z0-9_-]{1,64}$/;

/**
 * The exposed name a `tools/list` cursor continues after, or `null` when
 * it is not one `toolsCursorOf` could have written. A cursor carries no
 * secret: one made up only skips tools of the list the caller may see.
 *
 * @param cursor - The `cursor` param of the request, as sent.
 * @returns The exposed name, or null for a cursor that is not a string of at most 200 characters in the canonical
 *   encoding of a valid exposed name.
 */
export function toolsCursorPosition(cursor: unknown): string | null {
  if (typeof cursor !== "string" || cursor.length > 200) return null;
  const parsed = attemptSync((): unknown => JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
  if (!parsed.isOk) return null;
  const after = afterOf(parsed.value);
  if (after === undefined) return null;
  // Only the canonical encoding, so one position has one cursor.
  return toolsCursorOf(after) === cursor ? after : null;
}

/**
 * The exposed name of a decoded cursor that holds only `after`.
 *
 * @param position - The decoded cursor.
 * @returns The exposed name, or `undefined` when the cursor is not `{ after }` with a valid exposed name.
 */
function afterOf(position: unknown): string | undefined {
  if (typeof position !== "object" || position === null || Array.isArray(position)) return undefined;
  const after = "after" in position ? position.after : undefined;
  if (Object.keys(position).length !== 1 || typeof after !== "string") return undefined;
  return EXPOSED_NAME.test(after) ? after : undefined;
}
