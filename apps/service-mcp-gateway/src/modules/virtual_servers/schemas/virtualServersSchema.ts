import { z } from "zod";
import { virtualServersAttributesSchema } from "./virtualServersAttributesSchema.ts";

/** zod twin of `VirtualServers`: one `virtual-servers` resource object. */
export const virtualServersSchema = z.strictObject({
  type: z.literal("virtual-servers"),
  id: z.string(),
  attributes: virtualServersAttributesSchema,
});
