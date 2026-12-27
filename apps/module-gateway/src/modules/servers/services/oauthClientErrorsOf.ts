import type { IOAuthClientErrors } from "../interfaces/IOAuthClientErrors.ts";
import type { IOAuthClientValues } from "../interfaces/IOAuthClientValues.ts";

/** The most characters of a client ID the gateway takes. */
const CLIENT_ID_MAX_LENGTH = 256;

/** Whether a text is an issuer the gateway takes: an HTTP URL without a query or fragment. */
function isIssuer(text: string): boolean {
  const protocol = URL.canParse(text) ? new URL(text).protocol : "";
  return (protocol === "https:" || protocol === "http:") && !/[?#]/u.test(text);
}

/**
 * What the gateway would refuse of a pre-registered OAuth client. A client
 * secret goes only to an issuer an administrator named, so a client with a
 * secret needs one.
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
  };
}
