import { z } from "zod";
import { serversAttributesSchema } from "./serversAttributesSchema.ts";

/** zod twin of `Servers`: one `servers` resource object. */
export const serversSchema = z.strictObject({
  type: z.literal("servers"),
  id: z.string(),
  attributes: serversAttributesSchema,
});
