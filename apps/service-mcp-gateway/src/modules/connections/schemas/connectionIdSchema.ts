import { z } from "zod";

/** A connection id, `mcn_…`. */
export const connectionIdSchema = z
  .string()
  .regex(/^mcn_[0-9a-hjkmnp-tv-z]{26}$/u, "Must be a connection id.");
