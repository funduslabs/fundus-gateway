import { z } from "zod";
import { CREDENTIAL_MODES } from "../../../constants/CREDENTIAL_MODES.ts";
import { serverFieldSchemas } from "./serverFieldSchemas.ts";
import { serverPrefixSchema } from "./serverPrefixSchema.ts";
import { serverOwnerSchema } from "../../../schemas/serverOwnerSchema.ts";

/** A reference to a catalog template with the values of its URL variables. */
const templateReferenceSchema = z.strictObject({
  id: z.string().min(1).max(64),
  variables: z.record(z.string().regex(/^[a-z][A-Za-z0-9]{0,31}$/u), z.string().max(253)).default({}),
});

/**
 * zod twin of `ServersCreateDocument`: the request body of `createServer`.
 * Either `url` and `credentialMode`, or a `template` that gives both;
 * without a template the prefix is required too.
 */
export const serversCreateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("servers"),
    attributes: z
      .strictObject({
        name: serverFieldSchemas.name.optional(),
        description: serverFieldSchemas.description.optional(),
        url: serverFieldSchemas.url.optional(),
        prefix: serverPrefixSchema.optional(),
        owner: serverOwnerSchema,
        credentialMode: z.enum(CREDENTIAL_MODES).optional(),
        template: templateReferenceSchema.optional(),
      })
      .superRefine((attributes, context) => {
        const required =
          attributes.template === undefined ? (["name", "url", "prefix", "credentialMode"] as const) : [];
        for (const field of required) {
          if (attributes[field] === undefined) {
            context.addIssue({ code: "custom", path: [field], message: "Is required without a template." });
          }
        }
        if (attributes.template === undefined) return;
        for (const field of ["url", "credentialMode"] as const) {
          if (attributes[field] !== undefined) {
            context.addIssue({ code: "custom", path: [field], message: "Is given by the template." });
          }
        }
      }),
  }),
});
