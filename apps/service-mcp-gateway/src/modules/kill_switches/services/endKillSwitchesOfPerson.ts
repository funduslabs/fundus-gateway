import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { schemaTypes } from "@fundusstack/mcp-gateway-authz";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { gatewayActor } from "../../../shared/gatewayActor.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { blockedFilterOf } from "../mappers/blockedRelationshipsOf.ts";
import { killSwitchEventDataOf } from "../mappers/killSwitchEventDataOf.ts";
import { killSwitchStatusOf } from "../mappers/killSwitchStatusOf.ts";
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
 */
export async function endKillSwitchesOfPerson(
  transaction: TenantTransaction,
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
        actor: gatewayActor,
        data: killSwitchEventDataOf(row),
      });
      if (!emitted.isOk) return emitted;
      count += 1;
    }
    messageIds.push(
      await gatewayOutbox.enqueueRelationshipDelete(outbox, {
        filter: blockedFilterOf(row),
        resource: `${schemaTypes.gateway}:${transaction.tenantId}`,
      }),
    );
  }
  return ok({ count, messageIds });
}
