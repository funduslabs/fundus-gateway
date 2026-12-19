import type { z } from "zod";
import type { auditExplanationSchema } from "../schemas/auditExplanationSchema.ts";

/** Why a call was decided as it was, and the next step ("why was this blocked?"). */
export type IAuditExplanation = z.infer<typeof auditExplanationSchema>;
