import { z } from "zod";

/** An audit record id, `aud_` and 26 characters of lowercase Crockford base32 (`createId`). */
export const auditRecordIdSchema = z
  .string()
  .regex(/^aud_[0-9a-hjkmnp-tv-z]{26}$/u, "Must be an audit record id.");
