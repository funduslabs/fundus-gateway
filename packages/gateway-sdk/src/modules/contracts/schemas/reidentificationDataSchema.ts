import { z } from "zod";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** A re-identification and its approval; never the pseudonym, record ids, reason or comment. */
export const reidentificationDataSchema: z.ZodObject<
  { reidentificationId: z.ZodUUID; approvalId: z.ZodUUID },
  z.core.$strict
> = z.strictObject({
  reidentificationId: resourceIdSchema(),
  approvalId: resourceIdSchema(),
});
