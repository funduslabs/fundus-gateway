import { z } from "zod";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** A server whose observe mode changed: whether it is observed from now on. */
export const serverObserveModeChangedDataSchema: z.ZodObject<
  { serverId: z.ZodUUID; isObserved: z.ZodBoolean },
  z.core.$strict
> = z.strictObject({
  serverId: resourceIdSchema(),
  isObserved: z.boolean(),
});
