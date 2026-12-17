import { withPlatformEventTransactionThrowing } from "../../../shared/database/withPlatformEventTransactionThrowing.ts";
import { gatewayActor } from "../../../shared/gatewayActor.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { lockPseudonymMapping } from "../../../shared/pseudonyms/lockPseudonymMapping.ts";
import { pseudonymSqlOf } from "../../../shared/pseudonyms/pseudonymSqlOf.ts";
import { revokeConnectionsOfPerson } from "../../connections/index.ts";
import { endKillSwitchesOfPerson } from "../../kill_switches/index.ts";
import { lockGrantsOfPerson, revokeGrantsOfPerson } from "../../permissions/index.ts";
import { closeReidentificationsOfPseudonym } from "../../reidentifications/index.ts";
import type { PlatformEvent } from "../interfaces/PlatformEvent.ts";
import { isDeliveryHandled } from "../repositories/isDeliveryHandled.ts";
import { recordDelivery } from "../repositories/recordDelivery.ts";
import { applyQueuedRelationships } from "./applyQueuedRelationships.ts";
import { pseudonymOfErasedUser } from "./pseudonymOfErasedUser.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import { rethrownValueOf } from "../../../shared/results/rethrownValueOf.ts";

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
): Promise<void> {
  const { event, userId } = input;
  // First, in a transaction of its own, so the erasure below takes its locks in the order of a
  // reveal and of a person's own revocation: the mapping row or connection, then the subject lock.
  const pseudonym = await withPlatformEventTransactionThrowing(context, {
    tenantId: event.tenantId,
    work: async (transaction) =>
      (await isDeliveryHandled(transaction, event.id))
        ? undefined
        : pseudonymOfErasedUser(context, transaction, userId),
  });
  const messageIds = await withPlatformEventTransactionThrowing(context, {
    tenantId: event.tenantId,
    work: async (transaction) => {
      if (await isDeliveryHandled(transaction, event.id)) return [];
      let reidentificationCount = 0;
      if (pseudonym !== undefined && (await lockPseudonymMapping(transaction, pseudonym, "update"))) {
        reidentificationCount = rethrownValueOf(
          await closeReidentificationsOfPseudonym(transaction, pseudonym),
        );
      }
      const connectionCount = rethrownValueOf(
        await revokeConnectionsOfPerson(context, transaction, { userId }),
      );
      // Every row before the first queued relationship change, whose outbox lock a revocation or
      // release takes after its row too.
      await lockGrantsOfPerson(transaction, { userId });
      const killSwitches = await endKillSwitchesOfPerson(transaction, { userId });
      const grants = rethrownValueOf(await revokeGrantsOfPerson(transaction, { userId }));
      // Last: the journal entry is written outside this transaction and fences the person for good.
      valueOf(
        await context.pseudonymizer.forget({
          sql: pseudonymSqlOf(transaction),
          tenantId: transaction.tenantId,
          userId,
        }),
      );
      await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
        type: "mcp-gateway.person.erased",
        actor: gatewayActor,
        data: {
          grantCount: grants.count,
          killSwitchCount: killSwitches.count,
          connectionCount,
          reidentificationCount,
        },
      });
      await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
      return [...grants.messageIds, ...killSwitches.messageIds];
    },
  });
  context.logger.info("person erased", { tenantId: event.tenantId, eventId: event.id });
  await applyQueuedRelationships(context, { tenantId: event.tenantId, messageIds });
}
