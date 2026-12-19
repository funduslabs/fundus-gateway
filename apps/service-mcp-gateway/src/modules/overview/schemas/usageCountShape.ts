import { countSchema } from "./countSchema.ts";
import { auditCountShape } from "./auditCountShape.ts";

/** The calls of a group, their distinct callers, and how many were denied or only observed. */
export const usageCountShape = { ...auditCountShape, denied: countSchema, observed: countSchema } as const;
