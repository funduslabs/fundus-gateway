import { sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";

/**
 * Serialises the start and the end of the transaction's tenant purge
 * (ADR 0032 §5) until the transaction ends: a delivery decides whether to
 * start, take over or skip only after the one finishing it has committed
 * its receipt.
 */
export async function lockTenantPurge(transaction: TenantTransaction): Promise<void> {
  await transaction.database.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`fundus-tenant-purge:${transaction.tenantId}`}, 0))`,
  );
}
