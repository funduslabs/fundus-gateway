import { z } from "zod";
import { approvalReasonSchema } from "../../approvals/index.ts";

/**
 * zod twin of `ReidentificationDecisionDocument`: the body of
 * `approveReidentification` and `rejectReidentification`; both decisions
 * need a comment.
 */
export const reidentificationDecisionDocumentSchema = z.strictObject({
  meta: z.strictObject({ reason: approvalReasonSchema }),
});
