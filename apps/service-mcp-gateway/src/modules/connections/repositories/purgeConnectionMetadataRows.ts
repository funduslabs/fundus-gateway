import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { connectionsAuthorization } from "../tables/connectionsAuthorization.ts";
import { connectionsTarget } from "../../../tables/connectionsTarget.ts";

/** One batch of the tenant purge after the connections: authorizations, then targets and their clients. */
export function purgeConnectionMetadataRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [connectionsAuthorization, connectionsTarget], limit });
}
