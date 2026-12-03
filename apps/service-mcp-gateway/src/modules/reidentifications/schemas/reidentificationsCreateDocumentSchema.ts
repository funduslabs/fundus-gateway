import { z } from "zod";
import { isUnstorableText } from "../../../shared/text/isUnstorableText.ts";
import { MAX_CITED_RECORDS } from "../reidentificationConstants.ts";
import { auditRecordIdSchema } from "./auditRecordIdSchema.ts";

/**
 * zod twin of `ReidentificationsCreateDocument`: the request body of
 * `requestReidentification`: 1 to 100 different audit records and a reason
 * of 20 to 2,000 characters (ADR 0003 §3.1).
 */
export const reidentificationsCreateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("reidentifications"),
    attributes: z.strictObject({
      reason: z
        .string()
        .trim()
        .min(20)
        .max(2000)
        .refine((reason) => !isUnstorableText(reason), "Must not hold NUL or an unpaired surrogate."),
    }),
    relationships: z.strictObject({
      auditRecords: z.strictObject({
        data: z
          .array(z.strictObject({ type: z.literal("audit-records"), id: auditRecordIdSchema }))
          .min(1)
          .max(MAX_CITED_RECORDS)
          .refine(
            (records) => new Set(records.map((record) => record.id)).size === records.length,
            "Must name each audit record once.",
          ),
      }),
    }),
  }),
});
