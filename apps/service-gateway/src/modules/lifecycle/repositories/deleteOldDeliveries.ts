import { inArray, sql } from "drizzle-orm";
import type { IGatewayTransaction } from "../../../interfaces/IGatewayTransaction.ts";
import { outboxMessage } from "../../../tables/outboxMessage.ts";
import { DELIVERY_RETENTION_DAYS } from "../constants/DELIVERY_RETENTION_DAYS.ts";
import { lifecycleDelivery } from "../tables/lifecycleDelivery.ts";

/**
 * Deletes up to `limit` handled deliveries of any tenant that are older than
 * 30 days, the oldest first. With the delivery that deleted a tenant go the
 * messages the tenant still has in the outbox: nobody can receive them.
 *
 * @param database - A transaction of `withLifecycleSweeperTransaction`.
 * @param limit - The most deliveries to delete.
 * @returns The number of deleted deliveries; fewer than `limit` once none is left.
 */
export async function deleteOldDeliveries(database: IGatewayTransaction, limit: number): Promise<number> {
  const deleted = await database
    .delete(lifecycleDelivery)
    .where(
      sql`(${lifecycleDelivery.tenantId}, ${lifecycleDelivery.webhookId}) in (
        select tenant_id, webhook_id from ${lifecycleDelivery}
        where handled_at < now() - ${DELIVERY_RETENTION_DAYS} * interval '1 day'
        order by handled_at limit ${limit})`,
    )
    .returning({ tenantId: lifecycleDelivery.tenantId, eventType: lifecycleDelivery.eventType });
  const deletedTenants = deleted
    .filter(({ eventType }) => eventType === "platform.tenant.purge_due")
    .map(({ tenantId }) => tenantId);
  if (deletedTenants.length > 0) {
    await database.delete(outboxMessage).where(inArray(outboxMessage.tenantId, deletedTenants));
  }
  return deleted.length;
}
