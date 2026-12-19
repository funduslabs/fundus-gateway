import { z } from "zod";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** A closed re-identification, its approval and why it was closed. */
export const reidentificationClosedDataSchema: z.ZodObject<
  {
    reidentificationId: z.ZodUUID;
    approvalId: z.ZodUUID;
    reason: z.ZodEnum<{
      expired: "expired";
      not_revealed: "not_revealed";
      restored: "restored";
      subject_erased: "subject_erased";
    }>;
  },
  z.core.$strict
> = z.strictObject({
  reidentificationId: resourceIdSchema(),
  approvalId: resourceIdSchema(),
  reason: z.enum(["expired", "not_revealed", "subject_erased", "restored"]),
});
