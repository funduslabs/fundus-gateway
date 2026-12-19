import { sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { tenantPurge } from "../../../tables/tenantPurge.ts";

/**
 * Records that the purge of the transaction's tenant started, or takes over
 * one whose lease ran out, for the delivery holding `leaseToken`; from its
 * commit the tenant's requests are refused.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - Until when the data is retained, the delivery's lease token and the lease's length in milliseconds.
 */
export async function leaseTenantPurge(
  transaction: ITenantTransaction,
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
