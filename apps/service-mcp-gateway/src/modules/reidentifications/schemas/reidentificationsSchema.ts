import { z } from "zod";
import { auditRecordIdSchema } from "./auditRecordIdSchema.ts";
import { reidentificationsAttributesSchema } from "./reidentificationsAttributesSchema.ts";

/** zod twin of `Reidentifications`: one `reidentifications` resource object with the records it cites. */
export const reidentificationsSchema = z.strictObject({
  type: z.literal("reidentifications"),
  id: z.string(),
  attributes: reidentificationsAttributesSchema,
  relationships: z.strictObject({
    auditRecords: z.strictObject({
      data: z.array(z.strictObject({ type: z.literal("audit-records"), id: auditRecordIdSchema })),
    }),
  }),
});
