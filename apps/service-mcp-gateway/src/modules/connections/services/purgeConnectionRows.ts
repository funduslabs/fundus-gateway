import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { deleteConnection } from "../repositories/deleteConnection.ts";
import { findConnectionsOf } from "../repositories/findConnectionsOf.ts";
import { purgeConnectionMetadataRows } from "../repositories/purgeConnectionMetadataRows.ts";
import { revokeAtTarget } from "./revokeAtTarget.ts";

/**
 * One batch of the tenant purge (ADR 0032 §5): up to `limit` connections
 * of the transaction's tenant, each revoked at its target where it offers
 * revocation and then deleted with its tokens; once none is left, the
 * authorizations and targets. No event per connection: the purge emits one.
 * Returns how many rows it deleted, `0` when the module holds none.
 */
export async function purgeConnectionRows(
  context: Pick<ApplicationContext, "oauthConnections" | "logger">,
  transaction: TenantTransaction,
  limit: number,
): Promise<number> {
  const rows = await findConnectionsOf(transaction, { limit });
  for (const row of rows) {
    await revokeAtTarget(context, { transaction, row });
    await deleteConnection(transaction, row.id);
  }
  if (rows.length > 0) return rows.length;
  return purgeConnectionMetadataRows(transaction, limit);
}
