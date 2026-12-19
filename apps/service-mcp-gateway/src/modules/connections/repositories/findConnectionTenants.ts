import type { IGatewayTransaction } from "../../../interfaces/IGatewayTransaction.ts";
import { connectionsConnection } from "../../../tables/connectionsConnection.ts";
import { connectionsTarget } from "../../../tables/connectionsTarget.ts";

/**
 * The tenants with a connection or a target, read in a transaction of `withConnectionKeyMoveTransaction`.
 *
 * @param database - The transaction marked for the key move, which may read the rows of every tenant.
 * @returns The IDs of those tenants, each once, sorted.
 */
export async function findConnectionTenants(database: IGatewayTransaction): Promise<string[]> {
  const [connections, targets] = await Promise.all([
    database.selectDistinct({ tenantId: connectionsConnection.tenantId }).from(connectionsConnection),
    database.selectDistinct({ tenantId: connectionsTarget.tenantId }).from(connectionsTarget),
  ]);
  return [...new Set([...connections, ...targets].map((row) => row.tenantId))].toSorted();
}
