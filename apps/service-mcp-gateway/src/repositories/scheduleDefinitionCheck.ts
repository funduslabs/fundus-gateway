import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../interfaces/ITenantTransaction.ts";
import { serversDefinitionCheck } from "../tables/serversDefinitionCheck.ts";

/**
 * Schedules the next definition check of a server of the transaction's
 * tenant one interval from now and releases its lease; `isChecked` records
 * that every tool was listed now. With `leaseToken`, only while that claim
 * still holds the check; returns whether the row was changed.
 *
 * @param transaction - The tenant transaction to write in.
 * @param input - The server's ID, the interval in milliseconds, whether it was checked now and the claim's lease token.
 * @returns True if the check's row was changed, false if it is missing or another claim holds it.
 */
export async function scheduleDefinitionCheck(
  transaction: ITenantTransaction,
  input: {
    readonly serverId: string;
    readonly intervalMs: number;
    readonly isChecked?: boolean;
    readonly leaseToken?: string;
  },
): Promise<boolean> {
  const rows = await transaction.database
    .update(serversDefinitionCheck)
    .set({
      dueAt: sql`now() + ${input.intervalMs} * interval '1 millisecond'`,
      leasedUntil: null,
      leaseToken: null,
      ...(input.isChecked === true ? { checkedAt: sql`now()` } : {}),
    })
    .where(
      and(
        eq(serversDefinitionCheck.tenantId, transaction.tenantId),
        eq(serversDefinitionCheck.serverId, input.serverId),
        ...(input.leaseToken === undefined ? [] : [eq(serversDefinitionCheck.leaseToken, input.leaseToken)]),
      ),
    )
    .returning({ serverId: serversDefinitionCheck.serverId });
  return rows.length > 0;
}
