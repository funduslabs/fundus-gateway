import { z } from "zod";

/** zod twin of `AuditInputRequest`: one input request of a call, never its fields. */
export const auditInputRequestSchema = z.strictObject({
  type: z.enum(["elicitation", "sampling", "other"]),
  mode: z.string().nullable(),
  disposition: z.enum(["accepted", "declined", "cancelled", "refused"]),
});
