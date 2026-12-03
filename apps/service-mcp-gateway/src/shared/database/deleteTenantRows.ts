import { sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { TenantTransaction } from "./interfaces/TenantTransaction.ts";

/**
 * Deletes up to `limit` rows of the transaction's tenant from one table and
 * returns how many it deleted, for the tenant purge (ADR 0032 §5), which
 * deletes a large table in batches of their own transaction each.
 */
export async function deleteTenantRows(
  transaction: TenantTransaction,
  input: { readonly table: PgTable; readonly limit: number },
): Promise<number> {
  const { table, limit } = input;
  const rows = await transaction.database.execute(sql`
    delete from ${table}
    where ctid = any(array(select ctid from ${table} where tenant_id = ${transaction.tenantId} limit ${limit}))
    returning 1`);
  return rows.length;
}
