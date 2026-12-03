import { deleteTenantRowsOf } from "../../../shared/database/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { connectionsAuthorization } from "../tables/connectionsAuthorization.ts";
import { connectionsTarget } from "../tables/connectionsTarget.ts";

/** One batch of the tenant purge after the connections: authorizations, then targets and their clients (ADR 0032 §5). */
export function purgeConnectionMetadataRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [connectionsAuthorization, connectionsTarget], limit });
}
