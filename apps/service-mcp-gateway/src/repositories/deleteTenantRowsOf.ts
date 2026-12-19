import type { PgTable } from "drizzle-orm/pg-core";
import { deleteTenantRows } from "./deleteTenantRows.ts";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";

/**
 * One batch of a module's tenant purge: deletes up to `limit`
 * rows of the first of its tables, in the given order (dependents first),
 * that still holds rows of the transaction's tenant; `0` when none does.
 */
export async function deleteTenantRowsOf(
  transaction: ITenantTransaction,
  input: { readonly tables: readonly PgTable[]; readonly limit: number },
): Promise<number> {
  for (const table of input.tables) {
    const deleted = await deleteTenantRows(transaction, { table, limit: input.limit });
    if (deleted > 0) return deleted;
  }
  return 0;
}
