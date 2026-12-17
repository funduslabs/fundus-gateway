import { err, type IResult, ok } from "@fundusstack/core";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { applyRelationshipsInEffect } from "../../../shared/outbox/applyRelationshipsInEffect.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { killSwitchReleased } from "../killSwitchReleased.ts";
import { killSwitchEventDataOf } from "../mappers/killSwitchEventDataOf.ts";
import { killSwitchResourceOf } from "../mappers/killSwitchResourceOf.ts";
import { killSwitchStatusOf } from "../mappers/killSwitchStatusOf.ts";
import { findKillSwitch } from "../repositories/findKillSwitch.ts";
import { markKillSwitchReleasing } from "../repositories/markKillSwitchReleasing.ts";
import { mayStop } from "./mayStop.ts";
import { queueKillSwitchDeletion } from "./queueKillSwitchChange.ts";

/**
 * `releaseKillSwitch`: lifts a kill switch with a reason. Needs the
 * permission that triggers it (`mayStop`); a kill switch that is missing,
 * of another tenant or on a target the caller may not stop is `404`. In
 * one tenant transaction it becomes `releasing`,
 * `mcp-gateway.kill_switch.released` is emitted (once, the first time) and
 * the deletion of its relationships is queued; it still stops its target
 * until SpiceDB confirmed the deletion, then it is `released`. The answer
 * comes once it did (`503` otherwise: it stays `releasing`, and releasing
 * it again queues the deletion again). A released kill switch is `409`
 * `kill_switch_released`.
 */
export async function releaseKillSwitch(
  context: RequestContext,
  input: { readonly killSwitchId: string; readonly reason: string },
): Promise<IResult<OperationResult, RequestError>> {
  const { killSwitchId } = input;
  const found = await withTenantTransaction(context, async (transaction) =>
    ok(await findKillSwitch(transaction, { killSwitchId })),
  );
  if (!found.isOk) return found;
  if (found.value === undefined) return err(notFoundError("The kill switch"));
  const stoppable = await mayStop(context, found.value);
  if (!stoppable.isOk) return stoppable;
  if (!stoppable.value) return err(notFoundError("The kill switch"));
  const { caller } = context;
  const queued = await withTenantTransaction(context, async (transaction) => {
    const current = await findKillSwitch(transaction, { killSwitchId, lock: true });
    if (current === undefined) return err(notFoundError("The kill switch"));
    const status = killSwitchStatusOf(current);
    if (status === "released") return err(killSwitchReleased());
    const outbox = outboxTransactionOf(transaction);
    if (status === "releasing") return ok(await queueKillSwitchDeletion(outbox, current));
    const releasingWritten = await markKillSwitchReleasing(transaction, {
      killSwitchId,
      reason: input.reason,
      releasedByType: caller.principal.type,
      releasedById: caller.principal.id,
    });
    if (!releasingWritten.isOk) return releasingWritten;
    const releasing = releasingWritten.value;
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.kill_switch.released",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: killSwitchEventDataOf(releasing),
    });
    if (!emitted.isOk) return emitted;
    return ok(await queueKillSwitchDeletion(outbox, releasing));
  });
  if (!queued.isOk) return queued;
  const applied = await applyRelationshipsInEffect(context, queued.value);
  if (!applied.isOk) return applied;
  const released = await withTenantTransaction(context, async (transaction) =>
    ok(await findKillSwitch(transaction, { killSwitchId })),
  );
  if (!released.isOk) return released;
  // Gone with its server once the deletion was applied.
  if (released.value === undefined) return err(notFoundError("The kill switch"));
  return ok(createResourceResult({ status: 200, resource: killSwitchResourceOf(released.value) }));
}
