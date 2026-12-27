import { z } from "zod";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** A rejected server, with its approval request. */
export const serverRejectedDataSchema: z.ZodObject<
  { serverId: z.ZodUUID; approvalId: z.ZodOptional<z.ZodUUID> },
  z.core.$strict
> = z.strictObject({
  serverId: resourceIdSchema(),
  approvalId: resourceIdSchema().optional(),
});
