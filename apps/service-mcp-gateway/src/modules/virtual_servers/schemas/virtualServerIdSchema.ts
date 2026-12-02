import { z } from "zod";

/** A virtual server id, `vsr_` and 26 characters of lowercase Crockford base32 (`createId`). */
export const virtualServerIdSchema = z
  .string()
  .regex(/^vsr_[0-9a-hjkmnp-tv-z]{26}$/u, "Must be a virtual server id.");
