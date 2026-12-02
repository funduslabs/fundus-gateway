import { z } from "zod";
import { credentialModes } from "../serverConstants.ts";
import { serverFieldSchemas, serverPrefixSchema } from "./serverFieldSchemas.ts";
import { serverOwnerSchema } from "./serverOwnerSchema.ts";

/** zod twin of `ServersCreateDocument`: the request body of `registerServer`. */
export const serversCreateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("servers"),
    attributes: z.strictObject({
      name: serverFieldSchemas.name,
      description: serverFieldSchemas.description.default(""),
      url: serverFieldSchemas.url,
      prefix: serverPrefixSchema,
      owner: serverOwnerSchema,
      credentialMode: z.enum(credentialModes),
    }),
  }),
});
