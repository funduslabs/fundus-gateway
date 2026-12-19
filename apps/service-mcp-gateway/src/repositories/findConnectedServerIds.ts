import { and, eq, inArray } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { serversServer } from "../tables/serversServer.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";
import { connectionsTarget } from "../tables/connectionsTarget.ts";
import { currentTargetCondition } from "./currentTargetCondition.ts";

/**
 * The servers among `serverIds` of the transaction's tenant a person has a
 * usable connection to: made for the server's current URL and for the
 * issuer and client of its current target, as a call would use it.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The person's principal ID and the IDs of the servers to check.
 * @returns The IDs of the servers the person has a usable connection to.
 */
export async function findConnectedServerIds(
  transaction: ITenantTransaction,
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
    .innerJoin(connectionsTarget, currentTargetCondition)
    .where(
      and(
        eq(connectionsConnection.tenantId, transaction.tenantId),
        eq(connectionsConnection.principalId, input.principalId),
        inArray(connectionsConnection.serverId, [...input.serverIds]),
      ),
    );
  return new Set(rows.map((row) => row.serverId));
}
