import { z } from "zod";
import { approvalReasonSchema } from "../../../schemas/approvalReasonSchema.ts";

/** zod twin of `ApproveApprovalDocument`: the optional body of `approveApproval`, with an optional reason. */
export const approveApprovalDocumentSchema = z
  .strictObject({ meta: z.strictObject({ reason: approvalReasonSchema.optional() }) })
  .optional();
