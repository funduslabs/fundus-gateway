import { and, eq, sql } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { serversDefinitionCheck } from "../tables/serversDefinitionCheck.ts";

/**
 * Schedules the next definition check of a server of the transaction's
 * tenant one interval from now and releases its lease; `checked` records
 * that every tool was listed now. With `leaseToken`, only while that claim
 * still holds the check; returns whether the row was changed.
 */
export async function scheduleDefinitionCheck(
  transaction: TenantTransaction,
  input: {
    readonly serverId: string;
    readonly intervalMs: number;
    readonly checked?: boolean;
    readonly leaseToken?: string;
  },
): Promise<boolean> {
  const rows = await transaction.database
    .update(serversDefinitionCheck)
    .set({
      dueAt: sql`now() + ${input.intervalMs} * interval '1 millisecond'`,
      leasedUntil: null,
      leaseToken: null,
      ...(input.checked === true ? { checkedAt: sql`now()` } : {}),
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
