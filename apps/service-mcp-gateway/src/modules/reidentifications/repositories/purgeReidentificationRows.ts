import { deleteTenantRowsOf } from "../../../shared/database/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { reidentificationsDeadline } from "../tables/reidentificationsDeadline.ts";
import { reidentificationsRequest } from "../tables/reidentificationsRequest.ts";

/** One batch of the tenant purge: up to `limit` deadlines, then re-identifications of the transaction's tenant (ADR 0032 §5). */
export function purgeReidentificationRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, {
    tables: [reidentificationsDeadline, reidentificationsRequest],
    limit,
  });
}
