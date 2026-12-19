import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { GATEWAY_ACTOR } from "../../../constants/GATEWAY_ACTOR.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { blockedFilterOf } from "./blockedFilterOf.ts";
import { killSwitchEventDataOf } from "./killSwitchEventDataOf.ts";
import { killSwitchStatusOf } from "../../../services/killSwitchStatusOf.ts";
import { deleteKillSwitchesOfPerson } from "../repositories/deleteKillSwitchesOfPerson.ts";

/**
 * Ends the kill switches of a user the platform deleted (`user.deleted`), inside the caller's tenant transaction: every kill switch
 * naming the user is deleted, so the gateway keeps no record of the
 * person; one still active emits `mcp-gateway.kill_switch.released` with
 * the gateway as actor, and the deletion of the `blocked` relationships
 * of every one not yet confirmed released is queued with the tenant's
 * gateway. The platform has already ended the user's sessions and tokens,
 * so nothing of theirs reaches the gateway meanwhile. Returns how many were
 * active and the outbox message ids to apply after the commit.
 *
 * @param transaction - The caller's tenant transaction.
 * @param input - The platform's ID of the deleted user.
 * @returns The number of kill switches that were active, and the IDs of the queued relationship deletions.
 */
export async function endKillSwitchesOfPerson(
  transaction: ITenantTransaction,
  input: { readonly userId: string },
): Promise<IResult<{ readonly count: number; readonly messageIds: readonly string[] }, RequestError>> {
  const rows = await deleteKillSwitchesOfPerson(transaction, { type: "user", id: input.userId });
  const outbox = outboxTransactionOf(transaction);
  const messageIds: string[] = [];
  let count = 0;
  for (const row of rows) {
    const status = killSwitchStatusOf(row);
    if (status === "released") continue;
    if (status === "active") {
      const emitted = await gatewayOutbox.emitEvent(outbox, {
        type: "mcp-gateway.kill_switch.released",
        actor: GATEWAY_ACTOR,
        data: killSwitchEventDataOf(row),
      });
      if (!emitted.isOk) return emitted;
      count += 1;
    }
    messageIds.push(
      await gatewayOutbox.enqueueRelationshipDelete(outbox, {
        filter: blockedFilterOf(row),
        resource: `${SCHEMA_TYPES.gateway}:${transaction.tenantId}`,
      }),
    );
  }
  return ok({ count, messageIds });
}
