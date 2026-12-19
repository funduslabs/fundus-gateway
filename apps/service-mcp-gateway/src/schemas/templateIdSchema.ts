import { z } from "zod";

/** A template id: stable kebab-case, chosen once and never reused for another server. */
export const templateIdSchema = z
  .string()
  .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u, "Must be kebab-case.")
  .max(64);
