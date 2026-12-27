import { z } from "zod";
import { serverCredentialsAttributesSchema } from "./serverCredentialsAttributesSchema.ts";

/** zod twin of `ServerCredentials`: one `server-credentials` resource object, identified by its server's id. */
export const serverCredentialsSchema = z.strictObject({
  type: z.literal("server-credentials"),
  id: z.string(),
  attributes: serverCredentialsAttributesSchema,
});
