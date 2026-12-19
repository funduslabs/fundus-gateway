import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { deleteTenantRows } from "./deleteTenantRows.ts";
import { secretsDataKey } from "../tables/secretsDataKey.ts";

/**
 * One batch of the tenant purge: deletes up to `limit` data keys of the
 * transaction's tenant and returns how many. Once they are gone, no stored
 * secret of the tenant can be decrypted, also not from a backup; another
 * replica may hold a key in memory for up to `durations.dataKeyCache`.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param limit - The most data keys to delete in this batch.
 * @returns The number of data keys deleted; `0` once the tenant has none.
 */
export function purgeDataKeyRows(transaction: ITenantTransaction, limit: number): Promise<number> {
  return deleteTenantRows(transaction, { table: secretsDataKey, limit });
}
