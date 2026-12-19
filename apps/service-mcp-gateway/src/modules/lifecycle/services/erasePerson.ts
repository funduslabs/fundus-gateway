import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { withPlatformEventTransaction } from "../../../shared/database/withPlatformEventTransaction.ts";
import { gatewayActor } from "../../../shared/gatewayActor.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { lockPseudonymMapping } from "../../../shared/pseudonyms/lockPseudonymMapping.ts";
import { pseudonymSqlOf } from "../../../shared/pseudonyms/pseudonymSqlOf.ts";
import { revokeConnectionsOfPerson } from "../../connections/services/revokeConnectionsOfPerson.ts";
import { endKillSwitchesOfPerson } from "../../killSwitches/services/endKillSwitchesOfPerson.ts";
import { lockGrantsOfPerson } from "../../permissions/services/lockGrantsOfPerson.ts";
import { revokeGrantsOfPerson } from "../../permissions/services/revokeGrantsOfPerson.ts";
import { closeReidentificationsOfPseudonym } from "../../reidentifications/services/closeReidentificationsOfPseudonym.ts";
import type { PlatformEvent } from "../interfaces/PlatformEvent.ts";
import { isDeliveryHandled } from "../repositories/isDeliveryHandled.ts";
import { recordDelivery } from "../repositories/recordDelivery.ts";
import { applyQueuedRelationships } from "./applyQueuedRelationships.ts";
import { pseudonymOfErasedUser } from "./pseudonymOfErasedUser.ts";
import { requestErrorOfStack } from "../../../shared/results/requestErrorOfStack.ts";

/**
 * `user.deleted`: erases a person the
 * platform deleted. The pseudonym is found first, in a transaction of its
 * own; then, in one transaction of the event's tenant and with the
 * pseudonym's mapping row locked `FOR UPDATE`, it closes the pseudonym's
 * open re-identifications as `subject_erased`, revokes the person's
 * connections at the target and deletes their tokens, revokes their grants
 * and ends their kill switches, each with its event, and last calls
 * `forget`, which journals the person and deletes the mapping row: audit
 * records and past events keep the pseudonym, which then leads to nobody.
 * `mcp-gateway.person.erased` records the erasure with counts only. The
 * delivery is recorded in the same transaction, so a redelivery changes
 * nothing; the relationship deletions are applied after the commit.
 */
export async function erasePerson(
  context: ApplicationContext,
  input: { readonly event: PlatformEvent; readonly userId: string },
): Promise<IResult<void, RequestError>> {
  const { event, userId } = input;
  // First, in a transaction of its own, so the erasure below takes its locks in the order of a
  // reveal and of a person's own revocation: the mapping row or connection, then the subject lock.
  const found = await withPlatformEventTransaction(context, {
    tenantId: event.tenantId,
    work: async (transaction): Promise<IResult<string | undefined, RequestError>> =>
      (await isDeliveryHandled(transaction, event.id))
        ? ok(undefined)
        : pseudonymOfErasedUser(context, transaction, userId),
  });
  if (!found.isOk) return found;
  const pseudonym = found.value;
  const erased = await withPlatformEventTransaction(context, {
    tenantId: event.tenantId,
    work: async (transaction): Promise<IResult<readonly string[], RequestError>> => {
      if (await isDeliveryHandled(transaction, event.id)) return ok([]);
      let reidentificationCount = 0;
      if (pseudonym !== undefined && (await lockPseudonymMapping(transaction, pseudonym, "update"))) {
        const closed = await closeReidentificationsOfPseudonym(transaction, pseudonym);
        if (!closed.isOk) return closed;
        reidentificationCount = closed.value;
      }
      const revoked = await revokeConnectionsOfPerson(context, transaction, { userId });
      if (!revoked.isOk) return revoked;
      const connectionCount = revoked.value;
      // Every row before the first queued relationship change, whose outbox lock a revocation or
      // release takes after its row too.
      await lockGrantsOfPerson(transaction, { userId });
      const ended = await endKillSwitchesOfPerson(transaction, { userId });
      if (!ended.isOk) return ended;
      const killSwitches = ended.value;
      const revokedGrants = await revokeGrantsOfPerson(transaction, { userId });
      if (!revokedGrants.isOk) return revokedGrants;
      const grants = revokedGrants.value;
      // Last: the journal entry is written outside this transaction and fences the person for good.
      const forgotten = await context.pseudonymizer.forget({
        sql: pseudonymSqlOf(transaction),
        tenantId: transaction.tenantId,
        userId,
      });
      if (!forgotten.isOk) return err(requestErrorOfStack(forgotten.error));
      const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
        type: "mcp-gateway.person.erased",
        actor: gatewayActor,
        data: {
          grantCount: grants.count,
          killSwitchCount: killSwitches.count,
          connectionCount,
          reidentificationCount,
        },
      });
      if (!emitted.isOk) return emitted;
      await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
      return ok([...grants.messageIds, ...killSwitches.messageIds]);
    },
  });
  if (!erased.isOk) return erased;
  context.logger.info("person erased", { tenantId: event.tenantId, eventId: event.id });
  await applyQueuedRelationships(context, { tenantId: event.tenantId, messageIds: erased.value });
  return ok(undefined);
}
