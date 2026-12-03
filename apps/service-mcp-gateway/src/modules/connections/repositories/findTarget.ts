import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ConnectionServer } from "../interfaces/ConnectionServer.ts";
import type { ConnectionTarget } from "../interfaces/ConnectionTarget.ts";
import { connectionTargetOf } from "../mappers/connectionTargetOf.ts";
import { connectionsTarget } from "../tables/connectionsTarget.ts";

/**
 * The target of a server of the transaction's tenant, while it was found
 * for the server's current URL and OAuth configuration (ADR 0025 §2);
 * `undefined` when there is none or it is stale.
 */
export async function findTarget(
  transaction: TenantTransaction,
  server: ConnectionServer,
): Promise<ConnectionTarget | undefined> {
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
