import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { connectionsAuthorization } from "../tables/connectionsAuthorization.ts";
import { connectionsTarget } from "../../../tables/connectionsTarget.ts";

/** One batch of the tenant purge after the connections: authorizations, then targets and their clients. */
export function purgeConnectionMetadataRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [connectionsAuthorization, connectionsTarget], limit });
}
