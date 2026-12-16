import type { TenantTransaction } from "../database/interfaces/TenantTransaction.ts";
import { deleteTenantRows } from "../database/deleteTenantRows.ts";
import { secretsDataKey } from "./tables/secretsDataKey.ts";

/**
 * One batch of the tenant purge: deletes up to `limit` data keys of the
 * transaction's tenant and returns how many. Once they are gone, no stored
 * secret of the tenant can be decrypted, also not from a backup; another
 * replica may hold a key in memory for up to `durations.dataKeyCache`.
 */
export function purgeDataKeyRows(transaction: TenantTransaction, limit: number): Promise<number> {
  return deleteTenantRows(transaction, { table: secretsDataKey, limit });
}
