import { and, eq, sql } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { ITenantStateChange } from "../interfaces/ITenantStateChange.ts";
import { lifecycleTenantState } from "../tables/lifecycleTenantState.ts";

/**
 * Records the state an event of the platform reports for the transaction's
 * tenant, unless that half of the state came from a later event, and
 * returns whether the tenant's background work is paused now: while the
 * tenant is not `active` or the gateway is disabled for it. The row stays
 * locked until the transaction ends, so the events of a tenant follow
 * each other.
 *
 * @param transaction - The tenant transaction to write in.
 * @param change - The tenant's status or whether the gateway is enabled for it, with the event's time.
 * @returns Whether the tenant's background work is paused after the change.
 */
export async function saveTenantState(
  transaction: ITenantTransaction,
  change: ITenantStateChange,
): Promise<{ readonly isPaused: boolean }> {
  const { tenantId } = transaction;
  const occurredAt = new Date(change.occurredAt);
  const values =
    change.kind === "tenant"
      ? { tenantStatus: change.status, tenantStatusAt: occurredAt }
      : { productEnabled: change.isEnabled, productEnabledAt: occurredAt };
  const changedAt =
    change.kind === "tenant" ? lifecycleTenantState.tenantStatusAt : lifecycleTenantState.productEnabledAt;
  await transaction.database
    .insert(lifecycleTenantState)
    .values({ tenantId, id: tenantId, ...values })
    .onConflictDoUpdate({
      target: [lifecycleTenantState.tenantId, lifecycleTenantState.id],
      set: values,
      // An event older than the one recorded changes nothing.
      setWhere: sql`${changedAt} is null or ${changedAt} < excluded.${sql.identifier(changedAt.name)}`,
    });
  const [row] = await transaction.database
    .select({
      tenantStatus: lifecycleTenantState.tenantStatus,
      productEnabled: lifecycleTenantState.productEnabled,
    })
    .from(lifecycleTenantState)
    .where(and(eq(lifecycleTenantState.tenantId, tenantId), eq(lifecycleTenantState.id, tenantId)))
    .for("update");
  return { isPaused: (row?.tenantStatus ?? "active") !== "active" || row?.productEnabled === false };
}
