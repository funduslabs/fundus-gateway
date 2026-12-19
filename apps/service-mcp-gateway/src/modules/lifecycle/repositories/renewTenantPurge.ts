import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { tenantPurge } from "../../../tables/tenantPurge.ts";

/** Renews the lease of the purge while `leaseToken` still holds it, locking the record; whether it does. */
export async function renewTenantPurge(
  transaction: ITenantTransaction,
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
