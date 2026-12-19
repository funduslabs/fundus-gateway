import { z } from "zod";
import { virtualServerFieldSchemas } from "./virtualServerFieldSchemas.ts";
import { virtualServerIdSchema } from "../../../schemas/virtualServerIdSchema.ts";

/**
 * zod twin of `VirtualServersUpdateDocument`: the request body of
 * `updateVirtualServer`. The slug is immutable, so it is not
 * accepted; `tools` replaces the selected tools.
 */
export const virtualServersUpdateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("virtual-servers"),
    id: virtualServerIdSchema,
    attributes: z.strictObject({
      name: virtualServerFieldSchemas.name.optional(),
      description: virtualServerFieldSchemas.description.optional(),
      tools: virtualServerFieldSchemas.tools.optional(),
    }),
  }),
});
