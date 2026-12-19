import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { permissionsGrant } from "../../../tables/permissionsGrant.ts";

/** One batch of the tenant purge: up to `limit` grants of the transaction's tenant. */
export function purgePermissionRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [permissionsGrant], limit });
}
