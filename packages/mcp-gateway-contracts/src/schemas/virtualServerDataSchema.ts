import { z } from "zod";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** `data` of an event that carries only its virtual server. */
export const virtualServerDataSchema: z.ZodObject<{ virtualServerId: z.ZodUUID }, z.core.$strict> =
  z.strictObject({ virtualServerId: resourceIdSchema() });
