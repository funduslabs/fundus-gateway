import { deleteTenantRowsOf } from "../../../repositories/deleteTenantRowsOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { killSwitchesSwitch } from "../../../tables/killSwitchesSwitch.ts";

/**
 * One batch of the tenant purge: up to `limit` kill switches of the transaction's tenant.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param limit - The most kill switches to delete in this batch.
 * @returns The number of deleted kill switches; fewer than `limit` once none is left.
 */
export function purgeKillSwitchRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [killSwitchesSwitch], limit });
}
