import { z } from "zod";

/** A count. */
export const countSchema = z.int().nonnegative();

/** A timestamp of the API. */
export const timestampSchema = z.iso.datetime({ offset: true });

/** The calls of a group and their distinct callers. */
export const auditCountShape = { calls: countSchema, people: countSchema } as const;

/** The calls of a group, their distinct callers, and how many were denied or only observed. */
export const usageCountShape = { ...auditCountShape, denied: countSchema, observed: countSchema } as const;
