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
  const oauth = row.credentialMode === "oauth_per_person" ? serverOAuthConfigurationOf(row) : undefined;
  return {
    type: "server-credentials",
    id: row.id,
    attributes: {
      mode: serverCredentialsAttributesSchema.shape.mode.parse(row.credentialMode),
      reference: row.credentialReference,
      isSecretStored: row.credentialSecret !== null,
      injection: serverCredentialsAttributesSchema.shape.injection.parse(row.credentialInjection),
      headerName: row.credentialHeaderName,
      oauth:
        oauth === undefined
          ? null
          : {
              issuer: oauth.issuer,
              clientId: oauth.client?.clientId ?? null,
              clientSecretReference: oauth.client?.clientSecretReference ?? null,
              isClientSecretStored: (oauth.client?.clientSecret ?? null) !== null,
              tokenEndpointAuthMethod: oauth.client?.tokenEndpointAuthMethod ?? null,
              scopes: oauth.scopes === null ? null : [...oauth.scopes],
              redirectUri: redirectUri ?? null,
            },
      updatedAt: row.credentialUpdatedAt?.toISOString() ?? null,
    },
  };
}
