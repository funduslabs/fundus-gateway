import type { IConnectionTarget } from "../interfaces/IConnectionTarget.ts";
import type { connectionsTarget } from "../tables/connectionsTarget.ts";

/** The target of a `connections_target` row; the client's expiry is stored as text in JSON. */
export function connectionTargetOf(row: typeof connectionsTarget.$inferSelect): IConnectionTarget {
  const { clientSecretExpiresAt, ...rest } = row.client;
  return {
    target: row.target,
    client:
      clientSecretExpiresAt === undefined
        ? rest
        : { ...rest, clientSecretExpiresAt: new Date(clientSecretExpiresAt) },
    redirectUri: row.redirectUri,
  };
}
