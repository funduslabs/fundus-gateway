import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { lifecycleDelivery } from "../tables/lifecycleDelivery.ts";

/**
 * Whether the gateway handled the delivery with this `webhook-id` in the
 * transaction's tenant, locking out a concurrent delivery of it: the
 * transaction-scoped advisory lock makes the second wait until the first
 * committed, and then see its row.
 *
 * @param transaction - The tenant transaction to lock and read in.
 * @param webhookId - The delivery's `webhook-id` header.
 * @returns Whether a delivery with that ID is recorded as handled.
 */
export async function isDeliveryHandled(
  transaction: ITenantTransaction,
  webhookId: string,
): Promise<boolean> {
  await transaction.database.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`fundus-lifecycle:${transaction.tenantId}:${webhookId}`}, 0))`,
  );
  const [row] = await transaction.database
    .select({ webhookId: lifecycleDelivery.webhookId })
    .from(lifecycleDelivery)
    .where(
      and(eq(lifecycleDelivery.tenantId, transaction.tenantId), eq(lifecycleDelivery.webhookId, webhookId)),
    )
    .limit(1);
  return row !== undefined;
}
