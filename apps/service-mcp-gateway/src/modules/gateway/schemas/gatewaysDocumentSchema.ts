import { z } from "zod";
import { gatewaysAttributesSchema } from "./gatewaysAttributesSchema.ts";

/** zod twin of the `provisionGateway` response document: one `gateways` resource. */
export const gatewaysDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("gateways"),
    id: z.string(),
    attributes: gatewaysAttributesSchema,
  }),
});
