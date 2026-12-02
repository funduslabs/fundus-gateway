import { and, eq, inArray, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversServer } from "../../servers/index.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";
import { connectionsTarget } from "../tables/connectionsTarget.ts";

/**
 * The servers among `serverIds` of the transaction's tenant a person has a
 * usable connection to: made for the server's current URL and for the
 * issuer and client of its current target, as a call would use it (ADR 0025 §13).
 */
export async function findConnectedServerIds(
  transaction: TenantTransaction,
  input: { readonly principalId: string; readonly serverIds: readonly string[] },
): Promise<ReadonlySet<string>> {
  if (input.serverIds.length === 0) return new Set();
  const rows = await transaction.database
    .select({ serverId: connectionsConnection.serverId })
    .from(connectionsConnection)
    .innerJoin(
      serversServer,
      and(
        eq(serversServer.tenantId, connectionsConnection.tenantId),
        eq(serversServer.id, connectionsConnection.serverId),
        eq(serversServer.url, connectionsConnection.serverUrl),
      ),
    )
    .innerJoin(
      connectionsTarget,
      and(
        eq(connectionsTarget.tenantId, connectionsConnection.tenantId),
        eq(connectionsTarget.serverId, connectionsConnection.serverId),
        eq(connectionsTarget.serverUrl, serversServer.url),
        // The target's time came through JavaScript, which keeps milliseconds only.
        sql`${connectionsTarget.configuredAt} is not distinct from date_trunc('milliseconds', ${serversServer.credentialUpdatedAt})`,
        sql`${connectionsTarget.target} ->> 'issuer' = ${connectionsConnection.issuer}`,
        sql`${connectionsTarget.client} ->> 'clientId' = ${connectionsConnection.clientId}`,
      ),
    )
    .where(
      and(
        eq(connectionsConnection.tenantId, transaction.tenantId),
        eq(connectionsConnection.principalId, input.principalId),
        inArray(connectionsConnection.serverId, [...input.serverIds]),
      ),
    );
  return new Set(rows.map((row) => row.serverId));
}
