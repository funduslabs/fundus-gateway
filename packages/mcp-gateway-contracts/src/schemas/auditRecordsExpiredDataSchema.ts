import { z } from "zod";
import { countSchema } from "./countSchema.ts";
import { timeSchema } from "./timeSchema.ts";

/** One batch of the retention job: the cutoff and the three counts. */
export const auditRecordsExpiredDataSchema: z.ZodObject<
  {
    cutoff: z.ZodISODateTime;
    recordCount: z.ZodInt;
    reidentificationCount: z.ZodInt;
    pseudonymCount: z.ZodInt;
  },
  z.core.$strict
> = z.strictObject({
  cutoff: timeSchema,
  recordCount: countSchema,
  reidentificationCount: countSchema,
  pseudonymCount: countSchema,
});
