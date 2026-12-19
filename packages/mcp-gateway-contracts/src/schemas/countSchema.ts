import { z } from "zod";

/** zod schema of a count of records. */
export const countSchema: z.ZodInt = z.int().min(0);
