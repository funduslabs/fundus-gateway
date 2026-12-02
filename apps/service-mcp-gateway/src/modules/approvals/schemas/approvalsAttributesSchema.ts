import { z } from "zod";
import { approvalStatuses, approvalSubjectTypes, approvalWarnings } from "../approvalConstants.ts";
import { approvalActorSchema } from "./approvalActorSchema.ts";

const time = z.iso.datetime({ offset: true });

/** zod twin of `ApprovalsAttributes`: an approval request as the gateway answers it. */
export const approvalsAttributesSchema = z.strictObject({
  subjectType: z.enum(approvalSubjectTypes),
  status: z.enum(approvalStatuses),
  requester: approvalActorSchema,
  reason: z.string(),
  policy: z.strictObject({
    requiredApprovals: z.int().min(1),
    separation: z.enum(["four_eyes", "none"]),
    decisionReason: z.enum(["always", "rejection", "optional"]),
  }),
  snapshot: z.strictObject({
    url: z.string(),
    credentialMode: z.string(),
    tools: z.array(z.strictObject({ id: z.string(), name: z.string(), exposedName: z.string() })),
  }),
  warnings: z.array(z.enum(approvalWarnings)),
  decisions: z.array(
    z.strictObject({
      approver: approvalActorSchema,
      outcome: z.enum(["approved", "rejected"]),
      reason: z.string().nullable(),
      decidedAt: time,
      byRequester: z.boolean(),
    }),
  ),
  createdAt: time,
  closedAt: time.nullable(),
  closedBy: approvalActorSchema.nullable(),
  withdrawalReason: z.string().nullable(),
});
