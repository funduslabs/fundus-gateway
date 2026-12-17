import { z } from "zod";
import { auditRecordIdSchema } from "./auditRecordIdSchema.ts";
import { reidentificationsSchema } from "./reidentificationsSchema.ts";

/**
 * zod twin of `RevealedReidentificationDocument`: the answer of
 * `revealReidentification`, the re-identification and, once, the identity.
 */
export const revealedReidentificationDocumentSchema = z.strictObject({
  data: reidentificationsSchema,
  meta: z.strictObject({
    identity: z.strictObject({
      userId: z.string(),
      displayName: z.string().nullable(),
      clients: z.array(
        z.strictObject({
          auditRecordId: auditRecordIdSchema,
          client: z.string().nullable(),
          clientId: z.string().nullable(),
          clientName: z.string().nullable(),
        }),
      ),
    }),
  }),
});
