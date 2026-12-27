import { randomUUID } from "node:crypto";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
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
import { PURGE_LEASE_MS } from "../constants/PURGE_LEASE_MS.ts";
import type { ITenantPurgeRun } from "../interfaces/ITenantPurgeRun.ts";
import { inPurgeLease } from "./inPurgeLease.ts";
import { purgeOutbox } from "./purgeOutbox.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * `503` `purge_running`: another delivery runs the tenant's purge now; the platform delivers this one again.
 *
 * @returns The request error.
 */
function purgeRunning(): IRequestError {
  return { code: "purge_running", detail: "The data of this organization is being deleted already." };
}

/**
 * The start of a new purge: requests admitted before the purge end first; later ones see its record.
 *
 * @param transaction - The tenant transaction that writes the purge record.
 * @returns The time the tenant's data is retained until.
 */
async function newPurgeStart(transaction: ITenantTransaction): Promise<Date> {
  const until = new Date();
  await lockTenantWriters(transaction);
  return until;
}

/**
 * Takes the purge under this delivery's lease, unless the delivery was
 * handled before or another delivery holds it, and fences the pseudonymisation.
 *
 * @param run - The context, the tenant and the delivery's lease token.
 * @param event - The platform event of the delivery.
 * @returns The time the data is retained until, `undefined` for a delivery handled before, or `purge_running`.
 */
function takePurge(
  run: ITenantPurgeRun,
  event: IPlatformEvent,
): Promise<IResult<Date | undefined, IRequestError>> {
  const { context, tenantId, leaseToken } = run;
  return withPlatformEventTransaction(context, {
    tenantId,
    isPurge: true,
    work: async (transaction): Promise<IResult<Date | undefined, IRequestError>> => {
      await lockTenantPurge(transaction);
      if (await isDeliveryHandled(transaction, event.id)) return ok(undefined);
      const started = await findTenantPurge(transaction);
      if (started?.isLeased === true) return err(purgeRunning());
      const until = started?.dataRetainedUntil ?? (await newPurgeStart(transaction));
      await leaseTenantPurge(transaction, { dataRetainedUntil: until, leaseToken, leaseMs: PURGE_LEASE_MS });
      const fenced = await context.pseudonymizer.purgeTenant({ sql: pseudonymSqlOf(transaction), tenantId });
      if (!fenced.isOk) return err(requestErrorOfStack(fenced.error));
      return ok(until);
    },
  });
}

/**
 * Runs each module's purge step in batches of their own transaction, in the
 * order of `lifecycleOrder.tenantPurge`, each until it deletes nothing more.
 *
 * @param run - The context, the tenant and the delivery's lease token.
 * @returns Nothing, or the error of a batch.
 */
async function purgeModules(run: ITenantPurgeRun): Promise<IResult<void, IRequestError>> {
  for (const purge of run.context.lifecycle.tenantPurge) {
    let purged = await inPurgeLease(run, (transaction) => purge(run.context, transaction));
    while (purged.isOk && purged.value !== 0) {
      purged = await inPurgeLease(run, (transaction) => purge(run.context, transaction));
    }
    if (!purged.isOk) return purged;
  }
  return ok(undefined);
}

/**
 * Whether the platform deletes the tenant itself and not only the gateway's data of it.
 *
 * @param event - The platform event of the delivery.
 * @returns Whether nobody is left who could receive an event of the tenant.
 */
function isTenantDeleted(event: IPlatformEvent): boolean {
  return event.type === "platform.tenant.purge_due";
}

/**
 * Removes the purge record and records the delivery. When only the
 * gateway's data goes, it emits `mcp-gateway.tenant_data.purged`; for a
 * tenant that is deleted the platform takes no event any more.
 *
 * @param run - The context, the tenant and the delivery's lease token.
 * @param input - The platform event of the delivery and the time the data was retained until.
 * @returns Nothing, or the error of the event or the lease.
 */
function finishPurge(
  run: ITenantPurgeRun,
  input: { readonly event: IPlatformEvent; readonly retainedUntil: Date },
): Promise<IResult<void, IRequestError>> {
  const { event } = input;
  return inPurgeLease(run, async (transaction): Promise<IResult<void, IRequestError>> => {
    await lockTenantPurge(transaction);
    if (!isTenantDeleted(event)) {
      const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
        type: "mcp-gateway.tenant_data.purged",
        actor: GATEWAY_ACTOR,
        data: { dataRetainedUntil: input.retainedUntil.toISOString() },
      });
      if (!emitted.isOk) return emitted;
    }
    await deleteTenantPurge(transaction);
    await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
    return ok(undefined);
  });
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
 * `lifecycleOrder.tenantPurge` (`context.lifecycle`). For `platform.tenant.purge_due` the
 * tenant's outbox follows, since the platform takes nothing more of the
 * tenant; for `platform.product.purge_due` the tenant lives on, its outbox
 * is delivered and one `mcp-gateway.tenant_data.purged` emitted. Then the
 * purge record is removed and the erasure journal purged.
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
): Promise<IResult<void, IRequestError>> {
  const { event, tenantId } = input;
  const run = { context, tenantId, leaseToken: randomUUID() };
  const leased = await takePurge(run, event);
  if (!leased.isOk) return leased;
  const retainedUntil = leased.value;
  if (retainedUntil === undefined) return ok(undefined);
  context.logger.info("tenant data purge started", { tenantId });
  const modulesPurged = await purgeModules(run);
  if (!modulesPurged.isOk) return modulesPurged;
  if (isTenantDeleted(event)) {
    const outboxPurged = await purgeOutbox(run);
    if (!outboxPurged.isOk) return outboxPurged;
  }
  const finished = await finishPurge(run, { event, retainedUntil });
  if (!finished.isOk) return finished;
  const journalPurged = await withPlatformEventTransaction(context, {
    tenantId,
    isPurge: true,
    work: async (transaction): Promise<IResult<void, IRequestError>> => {
      const purged = await context.pseudonymizer.finishTenantPurge({
        sql: pseudonymSqlOf(transaction),
        tenantId,
      });
      return purged.isOk ? ok(undefined) : err(requestErrorOfStack(purged.error));
    },
  });
  if (!journalPurged.isOk) return journalPurged;
  context.logger.info("tenant data purged", { tenantId });
  return ok(undefined);
}
