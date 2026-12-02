import { z } from "zod";
import { connectionAuthorizationsAttributesSchema } from "./connectionAuthorizationsAttributesSchema.ts";

/** zod twin of `ConnectionAuthorizations`: one `connection-authorizations` resource object. */
export const connectionAuthorizationsSchema = z.strictObject({
  type: z.literal("connection-authorizations"),
  id: z.string(),
  attributes: connectionAuthorizationsAttributesSchema,
});
