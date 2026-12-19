import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { tenantPurge } from "../../../tables/tenantPurge.ts";

/**
 * The purge started for the transaction's tenant, locked until the transaction ends; `undefined` without one.
 *
 * @param transaction - The tenant transaction to read and lock in.
 * @returns Until when the data is retained and whether a delivery's lease still holds the purge, or undefined.
 */
export async function findTenantPurge(
  transaction: ITenantTransaction,
): Promise<{ readonly dataRetainedUntil: Date; readonly isLeased: boolean } | undefined> {
  const [row] = await transaction.database
    .select({
      dataRetainedUntil: tenantPurge.dataRetainedUntil,
      isLeased: sql<boolean>`${tenantPurge.leasedUntil} > clock_timestamp()`,
    })
    .from(tenantPurge)
    .where(and(eq(tenantPurge.tenantId, transaction.tenantId), eq(tenantPurge.id, transaction.tenantId)))
    .for("update");
  return row;
}
