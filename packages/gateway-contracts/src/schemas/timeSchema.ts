import { z } from "zod";

/** zod schema of a time with offset, as `occurredAt`. */
export const timeSchema: z.ZodISODateTime = z.iso.datetime({ offset: true });
