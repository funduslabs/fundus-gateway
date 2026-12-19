import type { ServerOAuthConfiguration } from "../interfaces/ServerOAuthConfiguration.ts";
import type { ServerRow } from "../../../interfaces/ServerRow.ts";
import type { oauthClientAuthMethods } from "../constants/oauthClientAuthMethods.ts";

/** The OAuth configuration of an `oauth_per_person` server row. */
export function serverOAuthConfigurationOf(
  row: Pick<
    ServerRow,
    | "oauthIssuer"
    | "oauthClientId"
    | "oauthClientSecretReference"
    | "oauthClientSecret"
    | "oauthClientAuthMethod"
    | "oauthScopes"
  >,
): ServerOAuthConfiguration {
  return {
    issuer: row.oauthIssuer,
    client:
      row.oauthClientId === null
        ? null
        : {
            clientId: row.oauthClientId,
            clientSecretReference: row.oauthClientSecretReference,
            clientSecret: row.oauthClientSecret,
            tokenEndpointAuthMethod: (row.oauthClientAuthMethod ??
              "none") as (typeof oauthClientAuthMethods)[number],
          },
    scopes: row.oauthScopes,
  };
}
