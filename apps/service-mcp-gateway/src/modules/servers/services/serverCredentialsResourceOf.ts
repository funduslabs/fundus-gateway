import type { IServerCredentialsResource } from "../interfaces/IServerCredentialsResource.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { serverOAuthConfigurationOf } from "../../../services/serverOAuthConfigurationOf.ts";
import { serverCredentialsAttributesSchema } from "../schemas/serverCredentialsAttributesSchema.ts";

/**
 * Turns a server row into its `server-credentials` resource: the mode and
 * how its credential is found and sent, or, for `oauth_per_person`, how
 * people connect their accounts with the server's callback URL
 * (`redirectUri`). It holds references, never values
 * (.docs/api.md rule 5): of a stored secret only whether one is stored.
 *
 * @param row - The server's row.
 * @param redirectUri - The server's OAuth callback URL; undefined shows `null`.
 * @returns The resource with the mode, reference, injection and, for `oauth_per_person`, the OAuth configuration.
 */
export function serverCredentialsResourceOf(
  row: IServerRow,
  redirectUri: string | undefined,
): IServerCredentialsResource {
  return {
    type: "server-credentials",
    id: row.id,
    attributes: {
      mode: serverCredentialsAttributesSchema.shape.mode.parse(row.credentialMode),
      reference: row.credentialReference,
      isSecretStored: row.credentialSecret !== null,
      injection: serverCredentialsAttributesSchema.shape.injection.parse(row.credentialInjection),
      headerName: row.credentialHeaderName,
      oauth: oauthAttributesOf(row, redirectUri),
      updatedAt: row.credentialUpdatedAt?.toISOString() ?? null,
    },
  };
}

/**
 * The OAuth configuration of an `oauth_per_person` server as the resource shows it: of a client secret only whether
 * one is stored.
 *
 * @param row - The server's row.
 * @param redirectUri - The server's OAuth callback URL; undefined shows `null`.
 * @returns The OAuth attributes, or `null` for another mode.
 */
function oauthAttributesOf(
  row: IServerRow,
  redirectUri: string | undefined,
): IServerCredentialsResource["attributes"]["oauth"] {
  if (row.credentialMode !== "oauth_per_person") return null;
  const oauth = serverOAuthConfigurationOf(row);
  const { client } = oauth;
  return {
    issuer: oauth.issuer,
    ...(client === null
      ? {
          clientId: null,
          clientSecretReference: null,
          isClientSecretStored: false,
          tokenEndpointAuthMethod: null,
        }
      : {
          clientId: client.clientId,
          clientSecretReference: client.clientSecretReference,
          isClientSecretStored: client.clientSecret !== null,
          tokenEndpointAuthMethod: client.tokenEndpointAuthMethod,
        }),
    scopes: oauth.scopes === null ? null : [...oauth.scopes],
    redirectUri: redirectUri ?? null,
  };
}
