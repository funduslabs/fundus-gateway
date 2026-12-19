import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { withPlatformEventTransaction } from "../../../repositories/withPlatformEventTransaction.ts";
import { GATEWAY_ACTOR } from "../../../constants/GATEWAY_ACTOR.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import type { IPersonErasureCounts } from "../../../interfaces/IPersonErasureCounts.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { lockPseudonymMapping } from "../../../repositories/lockPseudonymMapping.ts";
import { pseudonymSqlOf } from "../../../repositories/pseudonymSqlOf.ts";
import type { IPlatformEvent } from "../interfaces/IPlatformEvent.ts";
import { isDeliveryHandled } from "../repositories/isDeliveryHandled.ts";
import { recordDelivery } from "../repositories/recordDelivery.ts";
import { applyQueuedRelationships } from "./applyQueuedRelationships.ts";
import { pseudonymOfErasedUser } from "./pseudonymOfErasedUser.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * `user.deleted`: erases a person the
 * platform deleted. The pseudonym is found first, in a transaction of its
 * own; then, in one transaction of the event's tenant and with the
 * pseudonym's mapping row locked `FOR UPDATE`, it runs the modules' steps
 * in the order of `lifecycleOrder.personErasure` (`context.lifecycle`):
 * they close the pseudonym's open re-identifications as `subject_erased`,
 * revoke the person's connections at the target and delete their tokens,
 * end their kill switches and revoke their grants, each with its event. Last it calls
 * `forget`, which journals the person and deletes the mapping row: audit
 * records and past events keep the pseudonym, which then leads to nobody.
 * `mcp-gateway.person.erased` records the erasure with counts only. The
 * delivery is recorded in the same transaction, so a redelivery changes
 * nothing; the relationship deletions are applied after the commit.
 *
 * @param context - The application context with the lifecycle steps and the pseudonymizer.
 * @param input - The platform event and the ID of the deleted user.
 * @returns Nothing once the person is erased or the delivery was handled before, or the error of a step.
 */
export async function erasePerson(
  context: IApplicationContext,
  input: { readonly event: IPlatformEvent; readonly userId: string },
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
      const locked =
        pseudonym !== undefined && (await lockPseudonymMapping(transaction, pseudonym, "update"));
      const person = { userId, pseudonym: locked ? pseudonym : undefined };
      let counts: Partial<IPersonErasureCounts> = {};
      const messageIds: string[] = [];
      for (const step of context.lifecycle.personErasure) {
        const done = await step(context, transaction, person);
        if (!done.isOk) return done;
        counts = { ...counts, ...done.value.counts };
        messageIds.push(...done.value.messageIds);
      }
      // Last: the journal entry is written outside this transaction and fences the person for good.
      const forgotten = await context.pseudonymizer.forget({
        sql: pseudonymSqlOf(transaction),
        tenantId: transaction.tenantId,
        userId,
      });
      if (!forgotten.isOk) return err(requestErrorOfStack(forgotten.error));
      const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
        type: "mcp-gateway.person.erased",
        actor: GATEWAY_ACTOR,
        data: {
          grantCount: counts.grantCount ?? 0,
          killSwitchCount: counts.killSwitchCount ?? 0,
          connectionCount: counts.connectionCount ?? 0,
          reidentificationCount: counts.reidentificationCount ?? 0,
        },
      });
      if (!emitted.isOk) return emitted;
      await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
      return ok(messageIds);
    },
  });
  if (!erased.isOk) return erased;
  context.logger.info("person erased", { tenantId: event.tenantId, eventId: event.id });
  await applyQueuedRelationships(context, { tenantId: event.tenantId, messageIds: erased.value });
  return ok(undefined);
}
