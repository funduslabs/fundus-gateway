import { z } from "zod";
import { auditRules } from "../constants/auditConstants.ts";

/** zod twin of `AuditExplanation`: why a call was decided as it was, and the next step. */
export const auditExplanationSchema = z.strictObject({
  rule: z.enum(auditRules),
  permission: z.string().nullable(),
  summary: z.string(),
  nextStep: z.string().nullable(),
});
