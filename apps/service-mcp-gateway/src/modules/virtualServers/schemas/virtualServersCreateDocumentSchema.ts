import { z } from "zod";
import { virtualServerFieldSchemas } from "./virtualServerFieldSchemas.ts";
import { virtualServerSlugSchema } from "../../../schemas/virtualServerSlugSchema.ts";

/** zod twin of `VirtualServersCreateDocument`: the request body of `createVirtualServer`. */
export const virtualServersCreateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("virtual-servers"),
    attributes: z.strictObject({
      name: virtualServerFieldSchemas.name,
      slug: virtualServerSlugSchema,
      description: virtualServerFieldSchemas.description.default(""),
      tools: virtualServerFieldSchemas.tools.default([]),
    }),
  }),
});
