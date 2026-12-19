import { z } from "zod";
import { approvalDefinitionChanges } from "../../../constants/approvalDefinitionChanges.ts";
import { approvalStatuses } from "../constants/approvalStatuses.ts";
import { approvalSubjectTypes } from "../../../constants/approvalSubjectTypes.ts";
import { approvalWarnings } from "../../../constants/approvalWarnings.ts";
import { approvalActorSchema } from "./approvalActorSchema.ts";

const time = z.iso.datetime({ offset: true });

const snapshotTool = z.strictObject({ id: z.string(), name: z.string(), exposedName: z.string() });

/** A tool definition as the server listed it, with its pinned hash. */
const snapshotDefinition = z.strictObject({
  definition: z.record(z.string(), z.unknown()),
  definitionHash: z.string().regex(/^[0-9a-f]{64}$/u),
});

/** What a server's request approves: its URL, credential mode and the tools its discovery listed. */
const serverSnapshot = z.strictObject({
  url: z.string(),
  credentialMode: z.string(),
  tools: z.array(
    z.strictObject({
      ...snapshotTool.shape,
      // Unknown (`null`) in requests opened before pinning.
      definition: snapshotDefinition.shape.definition.nullable(),
      definitionHash: snapshotDefinition.shape.definitionHash,
    }),
  ),
});

/** What a tool's request approves: an added or changed definition, with the one it replaces. */
const toolSnapshot = z.strictObject({
  serverId: z.string(),
  tool: snapshotTool,
  change: z.enum(approvalDefinitionChanges),
  previous: snapshotDefinition.nullable(),
  current: snapshotDefinition,
  changedFields: z.array(z.string()),
});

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
  snapshot: z.union([serverSnapshot, toolSnapshot]),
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
