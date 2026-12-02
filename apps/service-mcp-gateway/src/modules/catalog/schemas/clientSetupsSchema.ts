import { z } from "zod";
import { clientSetupsAttributesSchema } from "./clientSetupsAttributesSchema.ts";

/** zod twin of `ClientSetups`: one `client-setups` resource object. */
export const clientSetupsSchema = z.strictObject({
  type: z.literal("client-setups"),
  id: z.string(),
  attributes: clientSetupsAttributesSchema,
});
