import type { IOAuthClientErrors } from "../interfaces/IOAuthClientErrors.ts";
import type { IOAuthClientValues } from "../interfaces/IOAuthClientValues.ts";
import { scopesOf } from "./scopesOf.ts";

/** The most characters of a client ID the gateway takes. */
const CLIENT_ID_MAX_LENGTH = 256;

/** The most scopes the gateway takes. */
const SCOPES_MAX_COUNT = 50;

/** A scope token the gateway takes (RFC 6749 §3.3): visible ASCII without `"` and `\`, at most 256 characters. */
const SCOPE_PATTERN = /^[\x21\x23-\x5b\x5d-\x7e]{1,256}$/u;

/** Whether a text is an issuer the gateway takes: an HTTP URL without a query or fragment. */
function isIssuer(text: string): boolean {
  const protocol = URL.canParse(text) ? new URL(text).protocol : "";
  return (protocol === "https:" || protocol === "http:") && !/[?#]/u.test(text);
}

/** Whether a text holds scopes the gateway takes, separated by spaces; a blank text is none. */
function areScopes(text: string): boolean {
  const scopes = scopesOf(text);
  return scopes.length <= SCOPES_MAX_COUNT && scopes.every((scope) => SCOPE_PATTERN.test(scope));
}

/**
 * What the gateway would refuse of a pre-registered OAuth client. A client
 * secret goes only to an issuer an administrator named, so a client with a
 * secret needs one. The scopes are optional, each a scope token.
 * @param values The client as entered.
 * @returns The key of a message per wrong field; empty when nothing is wrong.
 */
export function oauthClientErrorsOf(values: IOAuthClientValues): IOAuthClientErrors {
  const clientId = values.clientId.trim();
  const issuer = values.issuer.trim();
  const hasSecret = values.method !== "none";
  return {
    ...(clientId === "" || clientId.length > CLIENT_ID_MAX_LENGTH ? { clientId: "clientIdInvalid" } : {}),
    ...(hasSecret && values.clientSecretReference === null
      ? { clientSecretReference: "clientSecretMissing" }
      : {}),
    ...((hasSecret || issuer !== "") && !isIssuer(issuer) ? { issuer: "issuerInvalid" } : {}),
    ...(areScopes(values.scopes) ? {} : { scopes: "scopesInvalid" }),
  };
}
