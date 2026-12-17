import { createResourceResult, type OperationResult } from "@fundusstack/server";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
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
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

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
): Promise<OperationResult> {
  const { killSwitchId } = input;
  const found = await withTenantTransactionThrowing(context, (transaction) =>
    findKillSwitch(transaction, { killSwitchId }),
  );
  if (found === undefined || !(await mayStop(context, found)))
    throw fundusErrorOf(notFoundError("The kill switch"));
  const { caller } = context;
  const messageIds = await withTenantTransactionThrowing(context, async (transaction) => {
    const current = await findKillSwitch(transaction, { killSwitchId, lock: true });
    if (current === undefined) return undefined;
    const status = killSwitchStatusOf(current);
    if (status === "released") throw killSwitchReleased();
    const outbox = outboxTransactionOf(transaction);
    if (status === "releasing") return queueKillSwitchDeletion(outbox, current);
    const releasing = await markKillSwitchReleasing(transaction, {
      killSwitchId,
      reason: input.reason,
      releasedByType: caller.principal.type,
      releasedById: caller.principal.id,
    });
    await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.kill_switch.released",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: killSwitchEventDataOf(releasing),
    });
    return queueKillSwitchDeletion(outbox, releasing);
  });
  if (messageIds === undefined) throw fundusErrorOf(notFoundError("The kill switch"));
  valueOf(await applyRelationshipsInEffect(context, messageIds));
  const released = await withTenantTransactionThrowing(context, (transaction) =>
    findKillSwitch(transaction, { killSwitchId }),
  );
  // Gone with its server once the deletion was applied.
  if (released === undefined) throw fundusErrorOf(notFoundError("The kill switch"));
  return createResourceResult({ status: 200, resource: killSwitchResourceOf(released) });
}
