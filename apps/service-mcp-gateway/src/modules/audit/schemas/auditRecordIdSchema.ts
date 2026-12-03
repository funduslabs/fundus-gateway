import { z } from "zod";

/** An audit record id, `aud_…`. */
export const auditRecordIdSchema = z
  .string()
  .regex(/^aud_[0-9a-hjkmnp-tv-z]{26}$/u, "Must be an audit record id.");
