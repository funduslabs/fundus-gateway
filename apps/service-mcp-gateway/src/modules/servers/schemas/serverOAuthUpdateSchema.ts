import { secretReferenceSchema } from "./secretReferenceSchema.ts";
import { z } from "zod";
import { OAUTH_CLIENT_AUTH_METHODS } from "../../../constants/OAUTH_CLIENT_AUTH_METHODS.ts";
import type { ISchemaIssue } from "../interfaces/ISchemaIssue.ts";
import type { IOAuthClientSettings } from "../interfaces/IOAuthClientSettings.ts";

/** A scope token (RFC 6749 §3.3): visible ASCII without `"` and `\`. */
const scopeSchema = z
  .string()
  .regex(
    /^[\x21\x23-\x5b\x5d-\x7e]{1,256}$/u,
    "Must be a scope: visible ASCII without spaces, quotes or backslashes.",
  );

/**
 * zod schema of `oauth` in `updateServerCredentials`: the
 * issuer of a target without Protected Resource Metadata, a client
 * registered beforehand (its secret as the reference of a platform secret,
 * and then with the issuer it is registered at) and the scopes. Left out means discovered, registered or the target's.
 */
export const serverOAuthUpdateSchema = z
  .strictObject({
    issuer: z
      .url({ protocol: /^https?$/u })
      .max(2048)
      .refine((issuer) => !issuer.includes("?") && !issuer.includes("#"), "Must have no query or fragment.")
      .optional(),
    clientId: z.string().min(1).max(256).optional(),
    clientSecretReference: secretReferenceSchema.optional(),
    tokenEndpointAuthMethod: z.enum(OAUTH_CLIENT_AUTH_METHODS).optional(),
    scopes: z.array(scopeSchema).min(1).max(50).optional(),
  })
  .superRefine((oauth, context) => {
    for (const issue of oauthIssuesOf(oauth)) {
      context.addIssue({ code: "custom", path: [...issue.path], message: issue.message });
    }
  });

/**
 * The issues of OAuth settings: a client's fields need its ID, a secret needs an issuer and is there exactly when the
 * method authenticates with one.
 *
 * @param oauth - The settings.
 * @returns The issues, in the order they are reported.
 */
function oauthIssuesOf(oauth: IOAuthClientSettings): readonly ISchemaIssue[] {
  const clientIssues = (["clientSecretReference", "tokenEndpointAuthMethod"] as const)
    .filter((field) => oauth[field] !== undefined && oauth.clientId === undefined)
    .map((field) => ({ path: [field], message: "Needs a clientId." }));
  return [...clientIssues, ...secretIssuesOf(oauth), ...methodIssuesOf(oauth)];
}

/**
 * The issues of a client secret: only with the issuer the administrator named.
 *
 * @param oauth - The settings.
 * @returns The issues, in the order they are reported.
 */
function secretIssuesOf(oauth: IOAuthClientSettings): readonly ISchemaIssue[] {
  // A client secret goes only to the issuer the administrator named, never to one the server's metadata names.
  return oauth.clientSecretReference !== undefined && oauth.issuer === undefined
    ? [{ path: ["issuer"], message: "Is required with a clientSecretReference." }]
    : [];
}

/**
 * The issues of a client's authentication method: no secret for `none`, one for every other method.
 *
 * @param oauth - The settings.
 * @returns The issues, in the order they are reported.
 */
function methodIssuesOf(oauth: IOAuthClientSettings): readonly ISchemaIssue[] {
  if (oauth.clientId === undefined) return [];
  const method = oauth.tokenEndpointAuthMethod;
  const path = ["clientSecretReference"];
  const hasSecret = oauth.clientSecretReference !== undefined;
  if (method === "none" && hasSecret) {
    return [{ path, message: "Must be left out for the method none." }];
  }
  if (method !== undefined && method !== "none" && !hasSecret) {
    return [{ path, message: "Is required for a client that authenticates with a secret." }];
  }
  return [];
}
