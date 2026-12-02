import { parseSecretReference } from "@funduslabs/secrets";
import { z } from "zod";
import { credentialInjections } from "../serverConstants.ts";
import { credentialHeaderNameSchema } from "./credentialHeaderNameSchema.ts";
import { serverIdSchema } from "./serverIdSchema.ts";

/**
 * zod twin of `ServerCredentialsUpdateDocument`: the request body of
 * `updateServerCredentials`. The whole configuration is given each time:
 * a `reference` with its `injection` (and `headerName` for `header`), or
 * `reference: null`, which removes it. A reference, never a value.
 */
export const serverCredentialsUpdateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("server-credentials"),
    id: serverIdSchema,
    attributes: z
      .strictObject({
        reference: z
          .string()
          .max(1024)
          .refine(
            (reference) => parseSecretReference(reference) !== undefined,
            "Must be a secret reference: vault://<mount>/<path>[?version=<n>]#<field> or azkv://<vault>/<secret>[/<version>].",
          )
          .nullable(),
        injection: z.enum(credentialInjections).optional(),
        headerName: credentialHeaderNameSchema.optional(),
      })
      .superRefine((attributes, context) => {
        if (attributes.reference === null) {
          for (const field of ["injection", "headerName"] as const) {
            if (attributes[field] !== undefined) {
              context.addIssue({
                code: "custom",
                path: [field],
                message: "Must be left out without a reference.",
              });
            }
          }
          return;
        }
        if (attributes.injection === undefined) {
          context.addIssue({ code: "custom", path: ["injection"], message: "Is required with a reference." });
        }
        if ((attributes.injection === "header") !== (attributes.headerName !== undefined)) {
          context.addIssue({
            code: "custom",
            path: ["headerName"],
            message: "Is required with the injection header, and only then.",
          });
        }
      }),
  }),
});
