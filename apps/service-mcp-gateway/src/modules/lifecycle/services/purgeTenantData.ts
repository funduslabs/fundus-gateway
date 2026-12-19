import { randomUUID } from "node:crypto";
import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { withPlatformEventTransaction } from "../../../repositories/withPlatformEventTransaction.ts";
import { GATEWAY_ACTOR } from "../../../constants/GATEWAY_ACTOR.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { pseudonymSqlOf } from "../../../repositories/pseudonymSqlOf.ts";
import type { IPlatformEvent } from "../interfaces/IPlatformEvent.ts";
import { isDeliveryHandled } from "../repositories/isDeliveryHandled.ts";
import { recordDelivery } from "../repositories/recordDelivery.ts";
import { lockTenantPurge } from "../repositories/lockTenantPurge.ts";
import { lockTenantWriters } from "../repositories/lockTenantWriters.ts";
import { deleteTenantPurge } from "../repositories/deleteTenantPurge.ts";
import { findTenantPurge } from "../repositories/findTenantPurge.ts";
import { leaseTenantPurge } from "../repositories/leaseTenantPurge.ts";
import { renewTenantPurge } from "../repositories/renewTenantPurge.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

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
 * go in batches of their own transaction, in the order of
 * `lifecycleOrder.tenantPurge` (`context.lifecycle`); then the purge record is removed, one
 * `mcp-gateway.tenant_data.purged` emitted and the erasure journal purged.
 * The platform deletes the tenant's relationships itself. Each step is
 * idempotent: a crash resumes on the platform's next delivery once the
 * lease ran out, and a delivery handled before deletes nothing again.
 *
 * @param context - The application context with the lifecycle's purge steps and the pseudonymizer.
 * @param input - The platform event of the delivery and the ID of the tenant to purge.
 * @returns Nothing once the data is purged or the delivery was handled before; `purge_running` or
 *   `purge_lease_lost` while another delivery holds the purge.
 */
export async function purgeTenantData(
  context: IApplicationContext,
  input: { readonly event: IPlatformEvent; readonly tenantId: string },
): Promise<IResult<void, RequestError>> {
  const { event, tenantId } = input;
  const leaseToken = randomUUID();
  const inTenant = <TValue>(
    work: (transaction: ITenantTransaction) => Promise<IResult<TValue, RequestError>>,
  ) => withPlatformEventTransaction(context, { tenantId, work, isPurge: true });
  // Every later step runs only while this delivery still holds the purge.
  const inLease = <TValue>(
    work: (transaction: ITenantTransaction) => Promise<IResult<TValue, RequestError>>,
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
    if (started?.isLeased === true) return err(purgeRunning());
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
  for (const purge of context.lifecycle.tenantPurge) {
    for (;;) {
      const purged = await inLease((transaction) => purge(context, transaction));
      if (!purged.isOk) return purged;
      if (purged.value === 0) break;
    }
  }
  const finished = await inLease(async (transaction): Promise<IResult<void, RequestError>> => {
    await lockTenantPurge(transaction);
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.tenant_data.purged",
      actor: GATEWAY_ACTOR,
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
