import type { IServerOAuthConfiguration } from "../interfaces/IServerOAuthConfiguration.ts";
import type { IServerRow } from "../interfaces/IServerRow.ts";

/**
 * The OAuth configuration of an `oauth_per_person` server row.
 *
 * @param row - The server's OAuth columns.
 * @returns The issuer, the client (`null` without a client ID, auth method `none` by default) and the scopes.
 */
export function serverOAuthConfigurationOf(
  row: Pick<
    IServerRow,
    | "oauthIssuer"
    | "oauthClientId"
    | "oauthClientSecretReference"
    | "oauthClientSecret"
    | "oauthClientAuthMethod"
    | "oauthScopes"
  >,
): IServerOAuthConfiguration {
  return {
    issuer: row.oauthIssuer,
    client:
      row.oauthClientId === null
        ? null
        : {
            clientId: row.oauthClientId,
            clientSecretReference: row.oauthClientSecretReference,
            clientSecret: row.oauthClientSecret,
            tokenEndpointAuthMethod: row.oauthClientAuthMethod ?? "none",
          },
    scopes: row.oauthScopes,
  };
}
