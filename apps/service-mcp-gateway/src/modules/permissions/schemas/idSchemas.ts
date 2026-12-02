import { z } from "zod";

/** Crockford base32 body of a `createId` id. */
const ID_BODY = "[0-9a-hjkmnp-tv-z]{26}";

/** An id with the prefix, as `createId` makes it. */
export function prefixedIdSchema(prefix: string, description: string): z.ZodString {
  return z.string().regex(new RegExp(`^${prefix}_${ID_BODY}$`, "u"), `Must be ${description}.`);
}

/** A grant id, `pgr_…`. */
export const permissionIdSchema = prefixedIdSchema("pgr", "a permission id");

/** A server id, `srv_…`. */
export const serverIdSchema = prefixedIdSchema("srv", "a server id");

/** A tool id, `tol_…`. */
export const toolIdSchema = prefixedIdSchema("tol", "a tool id");
