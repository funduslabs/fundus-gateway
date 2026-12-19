import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import type { IConnectionServer } from "../interfaces/IConnectionServer.ts";
import type { IConnectionTarget } from "../interfaces/IConnectionTarget.ts";
import { connectionTargetOf } from "../services/connectionTargetOf.ts";
import { connectionsTarget } from "../tables/connectionsTarget.ts";

/**
 * The target of a server of the transaction's tenant, while it was found
 * for the server's current URL and OAuth configuration;
 * `undefined` when there is none or it is stale.
 *
 * @param transaction - The tenant transaction to read in.
 * @param server - The server's ID, current URL and when its OAuth configuration was last set.
 * @returns The server's current target, or undefined.
 */
export async function findTarget(
  transaction: ITenantTransaction,
  server: IConnectionServer,
): Promise<IConnectionTarget | undefined> {
  const [row] = await transaction.database
    .select()
    .from(connectionsTarget)
    .where(
      and(eq(connectionsTarget.tenantId, transaction.tenantId), eq(connectionsTarget.serverId, server.id)),
    )
    .limit(1);
  if (
    row === undefined ||
    row.serverUrl !== server.url ||
    row.configuredAt?.getTime() !== server.configuredAt?.getTime()
  ) {
    return undefined;
  }
  return connectionTargetOf(row);
}
