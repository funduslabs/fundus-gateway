import { countSchema } from "./countSchema.ts";

/** The calls of a group and their distinct callers. */
export const AUDIT_COUNT_SHAPE = { calls: countSchema, people: countSchema } as const;
