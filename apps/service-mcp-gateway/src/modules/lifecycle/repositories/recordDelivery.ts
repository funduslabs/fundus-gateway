import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { lifecycleDelivery } from "../tables/lifecycleDelivery.ts";

/**
 * Records that the gateway handled a delivery in the transaction's tenant,
 * in the transaction of its effect. The sweeper forgets it after 30 days
 * (`startLifecycleSweeper`).
 *
 * @param transaction - The tenant transaction of the delivery's effect.
 * @param input - The delivery's `webhook-id` and the type of the event it carried.
 */
export async function recordDelivery(
  transaction: ITenantTransaction,
  input: { readonly webhookId: string; readonly eventType: string },
): Promise<void> {
  await transaction.database
    .insert(lifecycleDelivery)
    .values({ tenantId: transaction.tenantId, webhookId: input.webhookId, eventType: input.eventType })
    .onConflictDoNothing();
}
