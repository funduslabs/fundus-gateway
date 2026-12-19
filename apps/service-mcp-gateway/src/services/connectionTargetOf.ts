import type { OAuthClientCredentials, OAuthTarget } from "@fundusstack/secrets";
import type { IConnectionTarget } from "../interfaces/IConnectionTarget.ts";
import type { connectionsTarget } from "../tables/connectionsTarget.ts";

/** The target of a `connections_target` row; the client's expiry is stored as text in JSON. */
export function connectionTargetOf(row: typeof connectionsTarget.$inferSelect): IConnectionTarget {
  const client = row.client as OAuthClientCredentials & { readonly clientSecretExpiresAt?: string | Date };
  const { clientSecretExpiresAt, ...rest } = client;
  return {
    target: row.target as OAuthTarget,
    client:
      clientSecretExpiresAt === undefined
        ? rest
        : { ...rest, clientSecretExpiresAt: new Date(clientSecretExpiresAt) },
    redirectUri: row.redirectUri,
  };
}
