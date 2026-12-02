import { z } from "zod";

/** An approval id, `apv_` and 26 characters of lowercase Crockford base32 (`createId`). */
export const approvalIdSchema = z.string().regex(/^apv_[0-9a-hjkmnp-tv-z]{26}$/u, "Must be an approval id.");
