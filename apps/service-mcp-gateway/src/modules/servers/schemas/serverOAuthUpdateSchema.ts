import { parseSecretReference } from "@fundusstack/secrets";
import { z } from "zod";
import { OAUTH_CLIENT_AUTH_METHODS } from "../../../constants/OAUTH_CLIENT_AUTH_METHODS.ts";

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
        (reference) => parseSecretReference(reference) !== undefined,
        "Must be a secret reference: vault://<mount>/<path>[?version=<n>]#<field> or azkv://<vault>/<secret>[/<version>].",
      )
      .optional(),
    clientSecret: z.string().min(1).max(4096).optional(),
    tokenEndpointAuthMethod: z.enum(OAUTH_CLIENT_AUTH_METHODS).optional(),
    scopes: z.array(scopeSchema).min(1).max(50).optional(),
  })
  .superRefine((oauth, context) => {
    for (const field of ["clientSecretReference", "clientSecret", "tokenEndpointAuthMethod"] as const) {
      if (oauth[field] !== undefined && oauth.clientId === undefined) {
        context.addIssue({ code: "custom", path: [field], message: "Needs a clientId." });
      }
    }
    if (oauth.clientSecretReference !== undefined && oauth.clientSecret !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["clientSecret"],
        message: "Must be left out with a clientSecretReference.",
      });
    }
    const secretField = oauth.clientSecret === undefined ? "clientSecretReference" : "clientSecret";
    const hasSecret = oauth.clientSecretReference !== undefined || oauth.clientSecret !== undefined;
    // A client secret goes only to the issuer the administrator named, never to one the server's metadata names.
    if (hasSecret && oauth.issuer === undefined) {
      context.addIssue({
        code: "custom",
        path: ["issuer"],
        message: `Is required with a ${secretField}.`,
      });
    }
    if (oauth.clientId === undefined) return;
    const method = oauth.tokenEndpointAuthMethod;
    if (method === "none" && hasSecret) {
      context.addIssue({
        code: "custom",
        path: [secretField],
        message: "Must be left out for the method none.",
      });
    }
    if (method !== undefined && method !== "none" && !hasSecret) {
      context.addIssue({
        code: "custom",
        path: ["clientSecretReference"],
        message: "Is required for a client that authenticates with a secret, or clientSecret.",
      });
    }
  });
