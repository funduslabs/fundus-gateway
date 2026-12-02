import { z } from "zod";

/** Why an approver decided: not blank, at most 1000 characters. */
export const approvalReasonSchema = z.string().trim().min(1).max(1000);
