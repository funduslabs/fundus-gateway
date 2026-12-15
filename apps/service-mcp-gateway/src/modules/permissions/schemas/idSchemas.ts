import { z } from "zod";

/** Crockford base32 body of a `createId` id. */
const ID_BODY = "[0-9a-hjkmnp-tv-z]{26}";

/**
 * The id of a platform resource (user, service account, team), with its
 * prefix, as the platform's `createId` makes it. The gateway's own ids are
 * UUIDv7.
 */
export function prefixedIdSchema(prefix: string, description: string): z.ZodString {
  return z.string().regex(new RegExp(`^${prefix}_${ID_BODY}$`, "u"), `Must be ${description}.`);
}

/** A grant id, a UUIDv7. */
export const permissionIdSchema = z.uuidv7("Must be a permission id.");

/** A server id, a UUIDv7. */
export const serverIdSchema = z.uuidv7("Must be a server id.");

/** A tool id, a UUIDv7. */
export const toolIdSchema = z.uuidv7("Must be a tool id.");
