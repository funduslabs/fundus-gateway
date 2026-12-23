import { z } from "zod";
import { DEFINITION_FINDING_REASONS } from "../constants/DEFINITION_FINDING_REASONS.ts";

/** zod twin of `ApprovalFinding`: a suspicious passage of a tool definition and why it is suspicious. */
export const definitionFindingSchema = z.strictObject({
  toolId: z.string(),
  pointer: z.string(),
  reason: z.enum(DEFINITION_FINDING_REASONS),
  before: z.string(),
  passage: z.string(),
  after: z.string(),
});
