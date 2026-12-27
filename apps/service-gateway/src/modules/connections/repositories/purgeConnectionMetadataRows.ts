import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { connectionsAuthorization } from "../tables/connectionsAuthorization.ts";
import { connectionsTarget } from "../../../tables/connectionsTarget.ts";

/**
 * One batch of the tenant purge after the connections: authorizations, then targets and their clients.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param limit - The most rows to delete in this batch.
 * @returns The number of deleted rows; fewer than `limit` once nothing is left.
 */
export function purgeConnectionMetadataRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [connectionsAuthorization, connectionsTarget], limit });
}
