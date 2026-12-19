import { parseSecretReference } from "@fundusstack/secrets";
import { z } from "zod";
import { CREDENTIAL_INJECTIONS } from "../../../constants/CREDENTIAL_INJECTIONS.ts";
import { credentialHeaderNameSchema } from "./credentialHeaderNameSchema.ts";
import { serverIdSchema } from "../../../schemas/serverIdSchema.ts";
import { serverOAuthUpdateSchema } from "./serverOAuthUpdateSchema.ts";

/** Visible ASCII with inner spaces: a value a header can carry without being split. */
const HEADER_VALUE = /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/u;

/** The ways to configure a credential; a document gives exactly one. */
const SOURCES = ["reference", "secret", "oauth"] as const;

/**
 * zod twin of `ServerCredentialsUpdateDocument`: the request body of
 * `updateServerCredentials`. The whole configuration is given each time:
 * for a secret reference, a `reference` with its `injection` (and
 * `headerName` for `header`), or `reference: null`, which removes it; for a
 * stored secret, the `secret` itself with its `injection`, or `secret: null`;
 * for OAuth per person, `oauth`, or `oauth: null`, which discovers and
 * registers again. A `secret` is written only: no answer, event or log
 * holds it.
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
          .nullable()
          .optional(),
        secret: z
          .string()
          .max(8192)
          .regex(
            HEADER_VALUE,
            "Must be printable ASCII without leading or trailing spaces, as a header carries it.",
          )
          .nullable()
          .optional(),
        injection: z.enum(CREDENTIAL_INJECTIONS).optional(),
        headerName: credentialHeaderNameSchema.optional(),
        oauth: serverOAuthUpdateSchema.nullable().optional(),
      })
      .superRefine((attributes, context) => {
        const given = SOURCES.filter((source) => attributes[source] !== undefined);
        if (given.length !== 1) {
          context.addIssue({
            code: "custom",
            path: [given[1] ?? "reference"],
            message:
              "Give exactly one of reference (a secret reference), secret (a stored secret) or oauth (OAuth per person).",
          });
          return;
        }
        if (attributes.oauth !== undefined || attributes.reference === null || attributes.secret === null) {
          for (const field of ["injection", "headerName"] as const) {
            if (attributes[field] !== undefined) {
              context.addIssue({
                code: "custom",
                path: [field],
                message: "Must be left out without a reference or a secret.",
              });
            }
          }
          return;
        }
        if (attributes.injection === undefined) {
          context.addIssue({
            code: "custom",
            path: ["injection"],
            message: "Is required with a reference or a secret.",
          });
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
