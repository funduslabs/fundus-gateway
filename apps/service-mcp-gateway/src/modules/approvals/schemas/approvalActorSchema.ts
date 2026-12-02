import { z } from "zod";

/** zod twin of `ApprovalActor`: a principal of the platform that asked or decided. */
export const approvalActorSchema = z.strictObject({
  type: z.enum(["user", "service_account"]),
  id: z.string(),
});
