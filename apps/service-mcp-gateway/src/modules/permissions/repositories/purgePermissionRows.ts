import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { permissionsGrant } from "../../../tables/permissionsGrant.ts";

/**
 * One batch of the tenant purge: up to `limit` grants of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param limit - The most rows to delete in this batch.
 * @returns The number of rows deleted, `0` when the tenant has no grants left.
 */
export function purgePermissionRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [permissionsGrant], limit });
}
