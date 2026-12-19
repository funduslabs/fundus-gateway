import { z } from "zod";
import { isUnstorableText } from "../../../services/isUnstorableText.ts";
import { SETTABLE_SERVER_STATUSES } from "../constants/SETTABLE_SERVER_STATUSES.ts";
import { serverFieldSchemas } from "./serverFieldSchemas.ts";
import { serverIdSchema } from "../../../schemas/serverIdSchema.ts";
import { serverOwnerSchema } from "../../../schemas/serverOwnerSchema.ts";

/**
 * zod twin of `ServersUpdateDocument`: the request body of `updateServer`.
 * The prefix is immutable and the credential mode belongs
 * to the credentials work, so neither is accepted here. `status` blocks or
 * unblocks the server, with an optional `reason`, and `observed` switches
 * observe mode; each needs another permission and has its own event, so
 * each is changed on its own.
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
        status: z.enum(SETTABLE_SERVER_STATUSES).optional(),
        reason: z
          .string()
          .trim()
          .min(1)
          .max(500)
          .refine((reason) => !isUnstorableText(reason), "Must not contain characters that cannot be stored.")
          .optional(),
        observed: z.boolean().optional(), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
      })
      .refine(
        ({ reason: _reason, ...attributes }) =>
          attributes.status === undefined || Object.keys(attributes).length === 1,
        { path: ["status"], message: "Must be changed on its own." },
      )
      .refine((attributes) => attributes.observed === undefined || Object.keys(attributes).length === 1, {
        path: ["observed"],
        message: "Must be changed on its own.",
      })
      .refine((attributes) => attributes.reason === undefined || attributes.status !== undefined, {
        path: ["reason"],
        message: "Only with a status.",
      }),
  }),
});
