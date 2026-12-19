import { and, eq, lt, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { lifecycleDelivery } from "../tables/lifecycleDelivery.ts";

/** How long a handled delivery is remembered: far beyond the platform's retries of one delivery. */
const RETENTION_DAYS = 30;

/**
 * Records that the gateway handled a delivery in the transaction's tenant,
 * in the transaction of its effect, and forgets the tenant's deliveries
 * older than 30 days.
 *
 * @param transaction - The tenant transaction of the delivery's effect.
 * @param input - The delivery's `webhook-id` and the type of the event it carried.
 */
export async function recordDelivery(
  transaction: ITenantTransaction,
  input: { readonly webhookId: string; readonly eventType: string },
): Promise<void> {
  await transaction.database
    .delete(lifecycleDelivery)
    .where(
      and(
        eq(lifecycleDelivery.tenantId, transaction.tenantId),
        lt(lifecycleDelivery.handledAt, sql`now() - ${RETENTION_DAYS} * interval '1 day'`),
      ),
    );
  await transaction.database
    .insert(lifecycleDelivery)
    .values({ tenantId: transaction.tenantId, webhookId: input.webhookId, eventType: input.eventType })
    .onConflictDoNothing();
}
