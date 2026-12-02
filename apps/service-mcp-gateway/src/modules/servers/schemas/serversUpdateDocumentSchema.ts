import { z } from "zod";
import { settableServerStatuses } from "../serverConstants.ts";
import { serverFieldSchemas } from "./serverFieldSchemas.ts";
import { serverIdSchema } from "./serverIdSchema.ts";
import { serverOwnerSchema } from "./serverOwnerSchema.ts";

/**
 * zod twin of `ServersUpdateDocument`: the request body of `updateServer`.
 * The prefix is immutable (ADR 0002 §3.2) and the credential mode belongs
 * to the credentials work, so neither is accepted here. `status` blocks or
 * unblocks the server; it needs another permission and has its own event,
 * so it is changed on its own (ADR 0009 §3).
 */
export const serversUpdateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("servers"),
    id: serverIdSchema,
    attributes: z
      .strictObject({
        name: serverFieldSchemas.name.optional(),
        description: serverFieldSchemas.description.optional(),
        url: serverFieldSchemas.url.optional(),
        owner: serverOwnerSchema.optional(),
        status: z.enum(settableServerStatuses).optional(),
      })
      .refine((attributes) => attributes.status === undefined || Object.keys(attributes).length === 1, {
        path: ["status"],
        message: "Must be changed on its own.",
      }),
  }),
});
