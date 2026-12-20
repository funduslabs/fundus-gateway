import { parseGatewaySecretReference } from "../../../services/parseGatewaySecretReference.ts";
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
 * registered beforehand (its secret as a secret reference or as a value the
 * gateway stores encrypted and never answers, and then with the issuer it is
 * registered at) and the scopes. Left out means discovered, registered or the target's.
 */
export const serverOAuthUpdateSchema = z
  .strictObject({
    issuer: z
      .url({ protocol: /^https?$/u })
      .max(2048)
      .refine((issuer) => !issuer.includes("?") && !issuer.includes("#"), "Must have no query or fragment.")
      .optional(),
    clientId: z.string().min(1).max(256).optional(),
    clientSecretReference: z
      .string()
      .max(1024)
      .refine(
        (reference) => parseGatewaySecretReference(reference) !== undefined,
        "Must be a secret reference: vault://<mount>/<path>[?version=<n>]#<field> or azkv://<vault>/<secret>[/<version>].",
      )
      .optional(),
    clientSecret: z.string().min(1).max(4096).optional(),
    tokenEndpointAuthMethod: z.enum(OAUTH_CLIENT_AUTH_METHODS).optional(),
    scopes: z.array(scopeSchema).min(1).max(50).optional(),
  })
  .superRefine((oauth, context) => {
    for (const issue of oauthIssuesOf(oauth)) {
      context.addIssue({ code: "custom", path: [...issue.path], message: issue.message });
    }
  });

/**
 * The issues of OAuth settings: a client's fields need its ID, one secret at most and with an issuer, and a secret
 * exactly when the method authenticates with one.
 *
 * @param oauth - The settings.
 * @returns The issues, in the order they are reported.
 */
function oauthIssuesOf(oauth: IOAuthClientSettings): readonly ISchemaIssue[] {
  const clientIssues = (["clientSecretReference", "clientSecret", "tokenEndpointAuthMethod"] as const)
    .filter((field) => oauth[field] !== undefined && oauth.clientId === undefined)
    .map((field) => ({ path: [field], message: "Needs a clientId." }));
  return [...clientIssues, ...secretIssuesOf(oauth), ...methodIssuesOf(oauth)];
}

/**
 * The issues of a client secret: not both forms, and only with the issuer the administrator named.
 *
 * @param oauth - The settings.
 * @returns The issues, in the order they are reported.
 */
function secretIssuesOf(oauth: IOAuthClientSettings): readonly ISchemaIssue[] {
  const issues: ISchemaIssue[] = [];
  if (oauth.clientSecretReference !== undefined && oauth.clientSecret !== undefined) {
    issues.push({ path: ["clientSecret"], message: "Must be left out with a clientSecretReference." });
  }
  // A client secret goes only to the issuer the administrator named, never to one the server's metadata names.
  if (hasSecret(oauth) && oauth.issuer === undefined) {
    issues.push({ path: ["issuer"], message: `Is required with a ${secretFieldOf(oauth)}.` });
  }
  return issues;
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
  if (method === "none" && hasSecret(oauth)) {
    return [{ path: [secretFieldOf(oauth)], message: "Must be left out for the method none." }];
  }
  if (method !== undefined && method !== "none" && !hasSecret(oauth)) {
    return [
      {
        path: ["clientSecretReference"],
        message: "Is required for a client that authenticates with a secret, or clientSecret.",
      },
    ];
  }
  return [];
}

/**
 * Whether the settings carry a client secret, in either form.
 *
 * @param oauth - The settings.
 * @returns `true` with a `clientSecretReference` or a `clientSecret`.
 */
function hasSecret(oauth: IOAuthClientSettings): boolean {
  return oauth.clientSecretReference !== undefined || oauth.clientSecret !== undefined;
}

/**
 * The field an issue about the client secret names.
 *
 * @param oauth - The settings.
 * @returns `clientSecret` when it is given, `clientSecretReference` otherwise.
 */
function secretFieldOf(oauth: IOAuthClientSettings): string {
  return oauth.clientSecret === undefined ? "clientSecretReference" : "clientSecret";
}
