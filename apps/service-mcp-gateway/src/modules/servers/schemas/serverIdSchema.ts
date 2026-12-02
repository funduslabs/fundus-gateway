import { z } from "zod";

/** A server id, `srv_` and 26 characters of lowercase Crockford base32 (`createId`). */
export const serverIdSchema = z.string().regex(/^srv_[0-9a-hjkmnp-tv-z]{26}$/u, "Must be a server id.");
