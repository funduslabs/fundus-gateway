import { z } from "zod";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** A reveal carries only the approval id. */
export const pseudonymReidentifiedDataSchema: z.ZodObject<{ approvalId: z.ZodUUID }, z.core.$strict> =
  z.strictObject({ approvalId: resourceIdSchema() });
