import { z } from "zod";

/** zod schema of the SHA-256 of a pinned definition, lowercase hex. */
export const definitionHashSchema: z.ZodString = z
  .string()
  .regex(/^[0-9a-f]{64}$/u, "must be a SHA-256 hex digest.");
