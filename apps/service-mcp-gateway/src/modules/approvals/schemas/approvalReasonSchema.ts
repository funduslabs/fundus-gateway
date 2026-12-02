import { z } from "zod";
import { isUnstorableText } from "../../../shared/text/isUnstorableText.ts";

/** Why an approver decided: not blank, at most 1000 characters, nothing PostgreSQL cannot store. */
export const approvalReasonSchema = z
  .string()
  .trim()
  .min(1)
  .max(1000)
  .refine((reason) => !isUnstorableText(reason), "Must not hold NUL or an unpaired surrogate.");
