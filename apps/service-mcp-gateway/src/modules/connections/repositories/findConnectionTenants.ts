import type { GatewayTransaction } from "../../../shared/database/interfaces/GatewayTransaction.ts";
import { connectionsConnection } from "../tables/connectionsConnection.ts";
import { connectionsTarget } from "../tables/connectionsTarget.ts";

/** The tenants with a connection or a target, read in a transaction of `withConnectionKeyMoveTransaction`. */
export async function findConnectionTenants(database: GatewayTransaction): Promise<string[]> {
  const [connections, targets] = await Promise.all([
    database.selectDistinct({ tenantId: connectionsConnection.tenantId }).from(connectionsConnection),
    database.selectDistinct({ tenantId: connectionsTarget.tenantId }).from(connectionsTarget),
  ]);
  return [...new Set([...connections, ...targets].map((row) => row.tenantId))].toSorted();
}
