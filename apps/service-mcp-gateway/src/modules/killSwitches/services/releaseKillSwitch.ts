import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { applyRelationshipsInEffect } from "../../../services/applyRelationshipsInEffect.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { killSwitchReleased } from "../errors/killSwitchReleased.ts";
import { killSwitchEventDataOf } from "./killSwitchEventDataOf.ts";
import { killSwitchResourceOf } from "./killSwitchResourceOf.ts";
import { killSwitchStatusOf } from "../../../services/killSwitchStatusOf.ts";
import { findKillSwitch } from "../../../repositories/findKillSwitch.ts";
import { markKillSwitchReleasing } from "../repositories/markKillSwitchReleasing.ts";
import { mayStop } from "./mayStop.ts";
import { queueKillSwitchDeletion } from "./queueKillSwitchDeletion.ts";

/**
 * Marks the locked kill switch `releasing`, emits
 * `mcp-gateway.kill_switch.released` the first time, and queues the deletion of its relationships.
 *
 * @param context - The request context of the caller releasing the kill switch.
 * @param input - The kill switch's ID and the reason for the release.
 * @returns The IDs of the queued deletions, or the `404`, `409` `kill_switch_released` or other error.
 */
function queueRelease(
  context: IRequestContext,
  input: { readonly killSwitchId: string; readonly reason: string },
): Promise<IResult<string[], IRequestError>> {
  const { killSwitchId } = input;
  const { caller } = context;
  return withTenantTransaction(context, async (transaction) => {
    const current = await findKillSwitch(transaction, { killSwitchId, shouldLock: true });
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
}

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
 *
 * @param context - The request context of the caller releasing the kill switch.
 * @param input - The kill switch's ID and the reason for the release.
 * @returns A `200` with the `kill-switches` resource once SpiceDB confirmed the deletion.
 */
export async function releaseKillSwitch(
  context: IRequestContext,
  input: { readonly killSwitchId: string; readonly reason: string },
): Promise<IResult<IOperationResult, IRequestError>> {
  const { killSwitchId } = input;
  const found = await withTenantTransaction(context, async (transaction) =>
    ok(await findKillSwitch(transaction, { killSwitchId })),
  );
  if (!found.isOk) return found;
  if (found.value === undefined) return err(notFoundError("The kill switch"));
  const stoppable = await mayStop(context, found.value);
  if (!stoppable.isOk) return stoppable;
  if (!stoppable.value) return err(notFoundError("The kill switch"));
  const queued = await queueRelease(context, input);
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
