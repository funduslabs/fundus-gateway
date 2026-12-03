import { z } from "zod";

/** A re-identification id, `rid_` and 26 characters of lowercase Crockford base32 (`createId`). */
export const reidentificationIdSchema = z
  .string()
  .regex(/^rid_[0-9a-hjkmnp-tv-z]{26}$/u, "Must be a re-identification id.");
