import type { IServerCredentialsChanges } from "@fundusstack/mcp-gateway-sdk";
import type { IOAuthClientValues } from "../interfaces/IOAuthClientValues.ts";
import type { IServerOAuth } from "../interfaces/IServerOAuth.ts";

/**
 * The change that sets a pre-registered OAuth client. The gateway replaces
 * the whole OAuth configuration, so the scopes go along as they are.
 * @param values The client as entered, without errors.
 * @param oauth The OAuth configuration as read.
 * @returns The change.
 */
export function oauthClientChangesOf(
  values: IOAuthClientValues,
  oauth: IServerOAuth,
): IServerCredentialsChanges {
  const { method, clientSecretReference } = values;
  const issuer = values.issuer.trim();
  return {
    oauth: {
      clientId: values.clientId.trim(),
      tokenEndpointAuthMethod: method,
      ...(method === "none" || clientSecretReference === null ? {} : { clientSecretReference }),
      ...(issuer === "" ? {} : { issuer }),
      ...(oauth.scopes === null ? {} : { scopes: oauth.scopes }),
    },
  };
}
