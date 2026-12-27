import { z } from "zod";

/** The value of a gateway setting before or after a change; every setting is a switch so far. */
export const settingValueSchema: z.ZodBoolean = z.boolean();
