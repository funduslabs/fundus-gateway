import { z } from "zod";
import { serverIdSchema } from "../../servers/schemas/serverIdSchema.ts";

/** zod twin of `ConnectionAuthorizationsCreateDocument`: the request body of `createConnectionAuthorization`. */
export const connectionAuthorizationsCreateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("connection-authorizations"),
    attributes: z.strictObject({ serverId: serverIdSchema }),
  }),
});
