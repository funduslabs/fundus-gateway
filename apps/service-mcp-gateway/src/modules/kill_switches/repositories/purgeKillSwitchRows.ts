import { deleteTenantRowsOf } from "../../../shared/database/deleteTenantRowsOf.ts";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { killSwitchesSwitch } from "../tables/killSwitchesSwitch.ts";

/** One batch of the tenant purge: up to `limit` kill switches of the transaction's tenant (ADR 0032 §5). */
export function purgeKillSwitchRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRowsOf(transaction, { tables: [killSwitchesSwitch], limit });
}
