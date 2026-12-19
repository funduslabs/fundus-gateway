import { z } from "zod";
import { APPROVAL_SUBJECT_TYPES } from "../constants/APPROVAL_SUBJECT_TYPES.ts";
import { approvalsAttributesSchema } from "./approvalsAttributesSchema.ts";

/** zod twin of `Approvals`: one `approvals` resource object with its subject. */
export const approvalsSchema = z.strictObject({
  type: z.literal("approvals"),
  id: z.string(),
  attributes: approvalsAttributesSchema,
  relationships: z.strictObject({
    subject: z.strictObject({
      data: z.strictObject({ type: z.enum(APPROVAL_SUBJECT_TYPES), id: z.string() }),
    }),
  }),
});
