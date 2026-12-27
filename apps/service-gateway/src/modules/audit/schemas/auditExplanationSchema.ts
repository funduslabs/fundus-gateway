import { z } from "zod";
import { AUDIT_RULES } from "../constants/AUDIT_RULES.ts";

/** zod twin of `AuditExplanation`: why a call was decided as it was, and the next step. */
export const auditExplanationSchema = z.strictObject({
  rule: z.enum(AUDIT_RULES),
  permission: z.string().nullable(),
  summary: z.string(),
  nextStep: z.string().nullable(),
});
