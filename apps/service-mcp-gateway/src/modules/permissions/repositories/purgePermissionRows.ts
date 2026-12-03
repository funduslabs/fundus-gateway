import { deleteTenantRowsOf } from "../../../shared/database/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { permissionsGrant } from "../tables/permissionsGrant.ts";

/** One batch of the tenant purge: up to `limit` grants of the transaction's tenant (ADR 0032 §5). */
export function purgePermissionRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [permissionsGrant], limit });
}
