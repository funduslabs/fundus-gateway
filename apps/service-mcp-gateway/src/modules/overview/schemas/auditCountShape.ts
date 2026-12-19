import { countSchema } from "./countSchema.ts";

/** The calls of a group and their distinct callers. */
export const auditCountShape = { calls: countSchema, people: countSchema } as const;
