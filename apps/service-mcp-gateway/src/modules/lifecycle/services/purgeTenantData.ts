import { randomUUID } from "node:crypto";
import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { TenantTransaction } from "../../../interfaces/TenantTransaction.ts";
import { withPlatformEventTransaction } from "../../../repositories/withPlatformEventTransaction.ts";
import { gatewayActor } from "../../../constants/gatewayActor.ts";
import type { ApplicationContext } from "../../../interfaces/ApplicationContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { pseudonymSqlOf } from "../../../repositories/pseudonymSqlOf.ts";
import { purgeDataKeyRows } from "../../../repositories/purgeDataKeyRows.ts";
import { purgeApprovalRows } from "../../approvals/repositories/purgeApprovalRows.ts";
import { purgeAuditRows } from "../../audit/repositories/purgeAuditRows.ts";
import { purgeConnectionRows } from "../../connections/services/purgeConnectionRows.ts";
import { purgeGatewayRows } from "../../gateway/repositories/purgeGatewayRows.ts";
import { purgeKillSwitchRows } from "../../killSwitches/repositories/purgeKillSwitchRows.ts";
import { purgePermissionRows } from "../../permissions/repositories/purgePermissionRows.ts";
import { purgeReidentificationRows } from "../../reidentifications/repositories/purgeReidentificationRows.ts";
import { purgeServerRows } from "../../servers/repositories/purgeServerRows.ts";
import { purgeVirtualServerRows } from "../../virtualServers/repositories/purgeVirtualServerRows.ts";
import type { PlatformEvent } from "../interfaces/PlatformEvent.ts";
import { isDeliveryHandled } from "../repositories/isDeliveryHandled.ts";
import { purgeLifecycleRows } from "../repositories/purgeLifecycleRows.ts";
import { recordDelivery } from "../repositories/recordDelivery.ts";
import { lockTenantPurge } from "../repositories/lockTenantPurge.ts";
import { lockTenantWriters } from "../repositories/lockTenantWriters.ts";
import { deleteTenantPurge } from "../repositories/deleteTenantPurge.ts";
import { findTenantPurge } from "../repositories/findTenantPurge.ts";
import { leaseTenantPurge } from "../repositories/leaseTenantPurge.ts";
import { renewTenantPurge } from "../repositories/renewTenantPurge.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/** Rows one transaction of the purge deletes. */
const BATCH_SIZE = 500;

/** Connections one transaction of the purge revokes at their targets, each within the target's timeout. */
const CONNECTION_BATCH_SIZE = 5;

/** How long a delivery holds the purge without finishing a batch; another delivery takes it over then. */
const LEASE_MS = 2 * 60_000;

/** `503` `purge_running`: another delivery runs the tenant's purge now; the platform delivers this one again. */
function purgeRunning(): RequestError {
  return { code: "purge_running", detail: "The data of this organization is being deleted already." };
}

/** `503` `purge_lease_lost`: another delivery took the purge over; it continues there. */
function purgeLeaseLost(): RequestError {
  return {
    code: "purge_lease_lost",
    detail: "Another delivery continues deleting this organization's data.",
  };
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
): Promise<IResult<void, RequestError>> {
  const { event, tenantId } = input;
  const leaseToken = randomUUID();
  const inTenant = <TValue>(
    work: (transaction: TenantTransaction) => Promise<IResult<TValue, RequestError>>,
  ) => withPlatformEventTransaction(context, { tenantId, work, purge: true });
  // Every later step runs only while this delivery still holds the purge.
  const inLease = <TValue>(
    work: (transaction: TenantTransaction) => Promise<IResult<TValue, RequestError>>,
  ) =>
    inTenant(async (transaction): Promise<IResult<TValue, RequestError>> => {
      if (!(await renewTenantPurge(transaction, { leaseToken, leaseMs: LEASE_MS })))
        return err(purgeLeaseLost());
      return work(transaction);
    });
  const leased = await inTenant(async (transaction): Promise<IResult<Date | undefined, RequestError>> => {
    await lockTenantPurge(transaction);
    if (await isDeliveryHandled(transaction, event.id)) return ok(undefined);
    const started = await findTenantPurge(transaction);
    if (started?.leased === true) return err(purgeRunning());
    let until = started?.dataRetainedUntil;
    if (until === undefined) {
      until = new Date();
      // Requests admitted before the purge end first; later ones see its record.
      await lockTenantWriters(transaction);
    }
    await leaseTenantPurge(transaction, { dataRetainedUntil: until, leaseToken, leaseMs: LEASE_MS });
    const fenced = await context.pseudonymizer.purgeTenant({ sql: pseudonymSqlOf(transaction), tenantId });
    if (!fenced.isOk) return err(requestErrorOfStack(fenced.error));
    return ok(until);
  });
  if (!leased.isOk) return leased;
  const retainedUntil = leased.value;
  if (retainedUntil === undefined) return ok(undefined);
  context.logger.info("tenant data purge started", { tenantId });
  const purgers: readonly ((transaction: TenantTransaction) => Promise<IResult<number, RequestError>>)[] = [
    async (transaction) => ok(await purgeReidentificationRows(transaction, BATCH_SIZE)),
    async (transaction) => ok(await purgeApprovalRows(transaction, BATCH_SIZE)),
    async (transaction) => ok(await purgeAuditRows(transaction, BATCH_SIZE)),
    (transaction) => purgeConnectionRows(context, transaction, CONNECTION_BATCH_SIZE),
    async (transaction) => ok(await purgePermissionRows(transaction, BATCH_SIZE)),
    async (transaction) => ok(await purgeKillSwitchRows(transaction, BATCH_SIZE)),
    async (transaction) => ok(await purgeVirtualServerRows(transaction, BATCH_SIZE)),
    async (transaction) => ok(await purgeServerRows(transaction, BATCH_SIZE)),
    async (transaction) => ok(await purgeDataKeyRows(transaction, BATCH_SIZE)),
    async (transaction) => ok(await purgeGatewayRows(transaction, BATCH_SIZE)),
    async (transaction) => ok(await purgeLifecycleRows(transaction, BATCH_SIZE)),
  ];
  for (const purge of purgers) {
    for (;;) {
      const purged = await inLease(purge);
      if (!purged.isOk) return purged;
      if (purged.value === 0) break;
    }
  }
  const finished = await inLease(async (transaction): Promise<IResult<void, RequestError>> => {
    await lockTenantPurge(transaction);
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.tenant_data.purged",
      actor: gatewayActor,
      data: { dataRetainedUntil: retainedUntil.toISOString() },
    });
    if (!emitted.isOk) return emitted;
    await deleteTenantPurge(transaction);
    await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
    return ok(undefined);
  });
  if (!finished.isOk) return finished;
  const journalPurged = await inTenant(async (transaction): Promise<IResult<void, RequestError>> => {
    const purged = await context.pseudonymizer.finishTenantPurge({
      sql: pseudonymSqlOf(transaction),
      tenantId,
    });
    return purged.isOk ? ok(undefined) : err(requestErrorOfStack(purged.error));
  });
  if (!journalPurged.isOk) return journalPurged;
  context.logger.info("tenant data purged", { tenantId });
  return ok(undefined);
}
