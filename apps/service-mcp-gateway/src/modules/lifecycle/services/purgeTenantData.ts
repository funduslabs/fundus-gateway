import { randomUUID } from "node:crypto";
import { FundusError } from "@fundusstack/core";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { withPlatformEventTransactionThrowing } from "../../../shared/database/withPlatformEventTransactionThrowing.ts";
import { gatewayActor } from "../../../shared/gatewayActor.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { pseudonymSqlOf } from "../../../shared/pseudonyms/pseudonymSqlOf.ts";
import { purgeDataKeyRows } from "../../../shared/secrets/purgeDataKeyRows.ts";
import { purgeApprovalRows } from "../../approvals/index.ts";
import { purgeAuditRows } from "../../audit/index.ts";
import { purgeConnectionRows } from "../../connections/index.ts";
import { purgeGatewayRows } from "../../gateway/index.ts";
import { purgeKillSwitchRows } from "../../kill_switches/index.ts";
import { purgePermissionRows } from "../../permissions/index.ts";
import { purgeReidentificationRows } from "../../reidentifications/index.ts";
import { purgeServerRows } from "../../servers/index.ts";
import { purgeVirtualServerRows } from "../../virtual_servers/index.ts";
import type { PlatformEvent } from "../interfaces/PlatformEvent.ts";
import { isDeliveryHandled } from "../repositories/isDeliveryHandled.ts";
import { purgeLifecycleRows } from "../repositories/purgeLifecycleRows.ts";
import { recordDelivery } from "../repositories/recordDelivery.ts";
import { lockTenantPurge } from "../repositories/lockTenantPurge.ts";
import { lockTenantWriters } from "../repositories/lockTenantWriters.ts";
import {
  deleteTenantPurge,
  findTenantPurge,
  leaseTenantPurge,
  renewTenantPurge,
} from "../repositories/tenantPurgeRecord.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import { rethrownValueOf } from "../../../shared/results/rethrownValueOf.ts";

/** Rows one transaction of the purge deletes. */
const BATCH_SIZE = 500;

/** Connections one transaction of the purge revokes at their targets, each within the target's timeout. */
const CONNECTION_BATCH_SIZE = 5;

/** How long a delivery holds the purge without finishing a batch; another delivery takes it over then. */
const LEASE_MS = 2 * 60_000;

/** `503` `purge_running`: another delivery runs the tenant's purge now; the platform delivers this one again. */
function purgeRunning(): FundusError {
  return new FundusError("purge_running", "The data of this organization is being deleted already.", {
    status: 503,
  });
}

/** `503` `purge_lease_lost`: another delivery took the purge over; it continues there. */
function purgeLeaseLost(): FundusError {
  return new FundusError(
    "purge_lease_lost",
    "Another delivery continues deleting this organization's data.",
    {
      status: 503,
    },
  );
}

/**
 * Deletes every piece of the tenant's data in the gateway, for
 * `platform.tenant.purge_due` and `platform.product.purge_due`
 * (`handleDeletionEvent`, which confirms it to the platform afterwards). The
 * purge record comes first, once every request admitted before it has
 * ended: from its commit the tenant's requests are refused, and the
 * pseudonymisation is fenced and its mapping and keys deleted
 * (`purgeTenant`). The delivery holds the purge under a lease that every
 * later step renews and checks, so two deliveries never purge side by side
 * and one whose lease was taken over stops (`503`). Then each module's rows
 * go in batches of their own transaction, connections revoked at their
 * target first and the data keys of the tenant's stored secrets after its
 * servers; then the purge record is removed, one
 * `mcp-gateway.tenant_data.purged` emitted and the erasure journal purged.
 * The platform deletes the tenant's relationships itself. Each step is
 * idempotent: a crash resumes on the platform's next delivery once the
 * lease ran out, and a delivery handled before deletes nothing again.
 */
export async function purgeTenantData(
  context: ApplicationContext,
  input: { readonly event: PlatformEvent; readonly tenantId: string },
): Promise<void> {
  const { event, tenantId } = input;
  const leaseToken = randomUUID();
  const inTenant = <TResult>(work: (transaction: TenantTransaction) => Promise<TResult>) =>
    withPlatformEventTransactionThrowing(context, { tenantId, work, purge: true });
  // Every later step runs only while this delivery still holds the purge.
  const inLease = <TResult>(work: (transaction: TenantTransaction) => Promise<TResult>) =>
    inTenant(async (transaction) => {
      if (!(await renewTenantPurge(transaction, { leaseToken, leaseMs: LEASE_MS }))) throw purgeLeaseLost();
      return work(transaction);
    });
  const retainedUntil = await inTenant(async (transaction) => {
    await lockTenantPurge(transaction);
    if (await isDeliveryHandled(transaction, event.id)) return undefined;
    const started = await findTenantPurge(transaction);
    if (started?.leased === true) throw purgeRunning();
    let until = started?.dataRetainedUntil;
    if (until === undefined) {
      until = new Date();
      // Requests admitted before the purge end first; later ones see its record.
      await lockTenantWriters(transaction);
    }
    await leaseTenantPurge(transaction, { dataRetainedUntil: until, leaseToken, leaseMs: LEASE_MS });
    valueOf(await context.pseudonymizer.purgeTenant({ sql: pseudonymSqlOf(transaction), tenantId }));
    return until;
  });
  if (retainedUntil === undefined) return;
  context.logger.info("tenant data purge started", { tenantId });
  const purgers: readonly ((transaction: TenantTransaction) => Promise<number>)[] = [
    (transaction) => purgeReidentificationRows(transaction, BATCH_SIZE),
    (transaction) => purgeApprovalRows(transaction, BATCH_SIZE),
    (transaction) => purgeAuditRows(transaction, BATCH_SIZE),
    async (transaction) =>
      rethrownValueOf(await purgeConnectionRows(context, transaction, CONNECTION_BATCH_SIZE)),
    (transaction) => purgePermissionRows(transaction, BATCH_SIZE),
    (transaction) => purgeKillSwitchRows(transaction, BATCH_SIZE),
    (transaction) => purgeVirtualServerRows(transaction, BATCH_SIZE),
    (transaction) => purgeServerRows(transaction, BATCH_SIZE),
    (transaction) => purgeDataKeyRows(transaction, BATCH_SIZE),
    (transaction) => purgeGatewayRows(transaction, BATCH_SIZE),
    (transaction) => purgeLifecycleRows(transaction, BATCH_SIZE),
  ];
  for (const purge of purgers) {
    while ((await inLease(purge)) > 0);
  }
  await inLease(async (transaction) => {
    await lockTenantPurge(transaction);
    const outbox = outboxTransactionOf(transaction);
    await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.tenant_data.purged",
      actor: gatewayActor,
      data: { dataRetainedUntil: retainedUntil.toISOString() },
    });
    await deleteTenantPurge(transaction);
    await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
  });
  await inTenant(async (transaction) =>
    valueOf(await context.pseudonymizer.finishTenantPurge({ sql: pseudonymSqlOf(transaction), tenantId })),
  );
  context.logger.info("tenant data purged", { tenantId });
}
