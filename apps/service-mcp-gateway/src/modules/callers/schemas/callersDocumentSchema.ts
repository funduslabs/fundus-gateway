import { z } from "zod";
import { callersAttributesSchema } from "./callersAttributesSchema.ts";

/** zod twin of the `getMe` response document: one `callers` resource. */
export const callersDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("callers"),
    id: z.string(),
    attributes: callersAttributesSchema,
  }),
});
