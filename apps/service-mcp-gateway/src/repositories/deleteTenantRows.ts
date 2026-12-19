import { sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";

/**
 * Deletes up to `limit` rows of the transaction's tenant from one table and
 * returns how many it deleted, for the tenant purge, which
 * deletes a large table in batches of their own transaction each.
 *
 * @param transaction - The tenant transaction to delete in.
 * @param input - The table, which has a `tenant_id` column, and the most rows to delete.
 * @returns The number of rows deleted; `0` once the table holds none of the tenant.
 */
export async function deleteTenantRows(
  transaction: ITenantTransaction,
  input: { readonly table: PgTable; readonly limit: number },
): Promise<number> {
  const { table, limit } = input;
  const rows = await transaction.database.execute(sql`
    delete from ${table}
    where ctid = any(array(select ctid from ${table} where tenant_id = ${transaction.tenantId} limit ${limit}))
    returning 1`);
  return rows.length;
}
