import { secretReferenceSchema } from "./secretReferenceSchema.ts";
import { z } from "zod";
import { CREDENTIAL_INJECTIONS } from "../../../constants/CREDENTIAL_INJECTIONS.ts";
import { credentialHeaderNameSchema } from "./credentialHeaderNameSchema.ts";
import { serverIdSchema } from "../../../schemas/serverIdSchema.ts";
import { serverOAuthUpdateSchema } from "./serverOAuthUpdateSchema.ts";
import type { ISchemaIssue } from "../interfaces/ISchemaIssue.ts";

/** The ways to configure a credential; a document gives exactly one. */
const SOURCES = ["reference", "oauth"] as const;

/**
 * zod twin of `ServerCredentialsUpdateDocument`: the request body of
 * `updateServerCredentials`. The whole configuration is given each time:
 * for a shared credential, the `reference` of a platform secret with its
 * `injection` (and `headerName` for `header`), or `reference: null`, which
 * removes it; for OAuth per person, `oauth`, or `oauth: null`, which
 * discovers and registers again. It never holds a value.
 */
export const serverCredentialsUpdateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("server-credentials"),
    id: serverIdSchema,
    attributes: z
      .strictObject({
        reference: secretReferenceSchema.nullable().optional(),
        injection: z.enum(CREDENTIAL_INJECTIONS).optional(),
        headerName: credentialHeaderNameSchema.optional(),
        oauth: serverOAuthUpdateSchema.nullable().optional(),
      })
      .superRefine((attributes, context) => {
        for (const issue of credentialIssuesOf(attributes)) {
          context.addIssue({ code: "custom", path: [...issue.path], message: issue.message });
        }
      }),
  }),
});

/**
 * The issues of a credential configuration: exactly one source, and an injection (with a header name for `header`)
 * only with a reference.
 *
 * @param attributes - The attributes of the document.
 * @returns The issues, in the order they are reported.
 */
function credentialIssuesOf(attributes: {
  readonly reference?: string | null | undefined;
  readonly oauth?: unknown;
  readonly injection?: string | undefined;
  readonly headerName?: string | undefined;
}): readonly ISchemaIssue[] {
  const given = SOURCES.filter((source) => attributes[source] !== undefined);
  if (given.length !== 1) {
    return [
      {
        path: [given[1] ?? "reference"],
        message:
          "Give exactly one of reference (the reference of a platform secret) or oauth (OAuth per person).",
      },
    ];
  }
  if (attributes.oauth !== undefined || attributes.reference === null) {
    return (["injection", "headerName"] as const)
      .filter((field) => attributes[field] !== undefined)
      .map((field) => ({ path: [field], message: "Must be left out without a reference." }));
  }
  return injectionIssuesOf(attributes);
}

/**
 * The issues of the injection of a reference.
 *
 * @param attributes - The injection and header name of the document.
 * @returns The issues, in the order they are reported.
 */
function injectionIssuesOf(attributes: {
  readonly injection?: string | undefined;
  readonly headerName?: string | undefined;
}): readonly ISchemaIssue[] {
  return [
    ...(attributes.injection === undefined
      ? [{ path: ["injection"], message: "Is required with a reference." }]
      : []),
    ...((attributes.injection === "header") === (attributes.headerName !== undefined)
      ? []
      : [{ path: ["headerName"], message: "Is required with the injection header, and only then." }]),
  ];
}
