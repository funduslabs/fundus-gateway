import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { tenantPurge } from "../../../shared/database/tables/tenantPurge.ts";

/** The purge started for the transaction's tenant, locked until the transaction ends; `undefined` without one. */
export async function findTenantPurge(
  transaction: TenantTransaction,
): Promise<{ readonly dataRetainedUntil: Date; readonly leased: boolean } | undefined> {
  const [row] = await transaction.database
    .select({
      dataRetainedUntil: tenantPurge.dataRetainedUntil,
      leased: sql<boolean>`${tenantPurge.leasedUntil} > clock_timestamp()`,
    })
    .from(tenantPurge)
    .where(and(eq(tenantPurge.tenantId, transaction.tenantId), eq(tenantPurge.id, transaction.tenantId)))
    .for("update");
  return row;
}

/**
 * Records that the purge of the transaction's tenant started, or takes over
 * one whose lease ran out, for the delivery holding `leaseToken`; from its
 * commit the tenant's requests are refused.
 */
export async function leaseTenantPurge(
  transaction: TenantTransaction,
  input: { readonly dataRetainedUntil: Date; readonly leaseToken: string; readonly leaseMs: number },
): Promise<void> {
  // The time now, not the transaction's start, which may lie long before a slow step's commit.
  const leasedUntil = sql`clock_timestamp() + ${input.leaseMs} * interval '1 millisecond'`;
  await transaction.database
    .insert(tenantPurge)
    .values({
      tenantId: transaction.tenantId,
      id: transaction.tenantId,
      dataRetainedUntil: input.dataRetainedUntil,
      leaseToken: input.leaseToken,
      leasedUntil,
    })
    .onConflictDoUpdate({
      target: [tenantPurge.tenantId, tenantPurge.id],
      set: { leaseToken: input.leaseToken, leasedUntil },
    });
}

/** Renews the lease of the purge while `leaseToken` still holds it, locking the record; whether it does. */
export async function renewTenantPurge(
  transaction: TenantTransaction,
  input: { readonly leaseToken: string; readonly leaseMs: number },
): Promise<boolean> {
  const rows = await transaction.database
    .update(tenantPurge)
    .set({ leasedUntil: sql`clock_timestamp() + ${input.leaseMs} * interval '1 millisecond'` })
    .where(
      and(
        eq(tenantPurge.tenantId, transaction.tenantId),
        eq(tenantPurge.id, transaction.tenantId),
        eq(tenantPurge.leaseToken, input.leaseToken),
      ),
    )
    .returning({ id: tenantPurge.id });
  return rows.length > 0;
}

/** Removes the purge record of the transaction's tenant once its last step is done. */
export async function deleteTenantPurge(transaction: TenantTransaction): Promise<void> {
  await transaction.database
    .delete(tenantPurge)
    .where(and(eq(tenantPurge.tenantId, transaction.tenantId), eq(tenantPurge.id, transaction.tenantId)));
}
