import { z } from "zod";
import { timeSchema } from "./timeSchema.ts";

/**
 * The purge after `platform.tenant.purge_due` or `platform.product.purge_due`:
 * one event, none per record; `dataRetainedUntil` is when the purge started.
 */
export const tenantDataPurgedDataSchema: z.ZodObject<
  { dataRetainedUntil: z.ZodISODateTime },
  z.core.$strict
> = z.strictObject({ dataRetainedUntil: timeSchema });
