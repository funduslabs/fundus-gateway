import { countSchema } from "./countSchema.ts";
import { AUDIT_COUNT_SHAPE } from "./AUDIT_COUNT_SHAPE.ts";

/** The calls of a group, their distinct callers, and how many were denied or only observed. */
export const USAGE_COUNT_SHAPE = {
  ...AUDIT_COUNT_SHAPE,
  denied: countSchema,
  observed: countSchema,
} as const;
