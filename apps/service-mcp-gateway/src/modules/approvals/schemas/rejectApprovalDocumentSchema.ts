import { z } from "zod";
import { approvalReasonSchema } from "../../../schemas/approvalReasonSchema.ts";

/** zod twin of `RejectApprovalDocument`: the body of `rejectApproval`; a rejection needs a reason. */
export const rejectApprovalDocumentSchema = z.strictObject({
  meta: z.strictObject({ reason: approvalReasonSchema }),
});
