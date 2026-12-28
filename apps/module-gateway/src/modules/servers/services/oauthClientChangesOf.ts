import type { IServerCredentialsChanges } from "@fundusstack/gateway-sdk";
import type { IOAuthClientValues } from "../interfaces/IOAuthClientValues.ts";
import { scopesOf } from "./scopesOf.ts";

/**
 * The change that sets a pre-registered OAuth client and its scopes. The
 * gateway replaces the whole OAuth configuration, so every setting goes
 * along; no scopes leave them to the target.
 * @param values The client as entered, without errors.
 * @returns The change.
 */
export function oauthClientChangesOf(values: IOAuthClientValues): IServerCredentialsChanges {
  const { method, clientSecretReference } = values;
  const issuer = values.issuer.trim();
  const scopes = scopesOf(values.scopes);
  return {
    oauth: {
      clientId: values.clientId.trim(),
      tokenEndpointAuthMethod: method,
      ...(method === "none" || clientSecretReference === null ? {} : { clientSecretReference }),
      ...(issuer === "" ? {} : { issuer }),
      ...(scopes.length === 0 ? {} : { scopes }),
    },
  };
}
