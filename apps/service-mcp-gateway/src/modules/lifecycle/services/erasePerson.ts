import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withPlatformEventTransaction } from "../../../repositories/withPlatformEventTransaction.ts";
import { GATEWAY_ACTOR } from "../../../constants/GATEWAY_ACTOR.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import type { IPersonErasureCounts } from "../../../interfaces/IPersonErasureCounts.ts";
import type { IPersonErasureOutcome } from "../../../interfaces/IPersonErasureOutcome.ts";
import type { IErasedPerson } from "../../../interfaces/IErasedPerson.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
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
 * Runs the modules' erasure steps in the order of `lifecycleOrder.personErasure`.
 *
 * @param context - The application context with the lifecycle steps.
 * @param transaction - The tenant transaction, with the pseudonym's mapping row locked.
 * @param person - The user and their pseudonym, if its mapping row was locked.
 * @returns The counts and the queued relationship messages of all steps, or the error of the first that failed.
 */
async function runErasureSteps(
  context: IApplicationContext,
  transaction: ITenantTransaction,
  person: IErasedPerson,
): Promise<IResult<IPersonErasureOutcome, IRequestError>> {
  let counts: Partial<IPersonErasureCounts> = {};
  const messageIds: string[] = [];
  for (const step of context.lifecycle.personErasure) {
    const done = await step(context, transaction, person);
    if (!done.isOk) return done;
    counts = { ...counts, ...done.value.counts };
    messageIds.push(...done.value.messageIds);
  }
  return ok({ counts, messageIds });
}

/**
 * Last: calls `forget`, whose journal entry is written outside this
 * transaction and fences the person for good, emits
 * `mcp-gateway.person.erased` with counts only and records the delivery.
 *
 * @param context - The application context with the pseudonymizer.
 * @param transaction - The tenant transaction.
 * @param input - The platform event, the user's ID and the counts of the steps.
 * @returns Nothing, or the error of `forget` or of the event.
 */
async function forgetPerson(
  context: IApplicationContext,
  transaction: ITenantTransaction,
  input: {
    readonly event: IPlatformEvent;
    readonly userId: string;
    readonly counts: Partial<IPersonErasureCounts>;
  },
): Promise<IResult<void, IRequestError>> {
  const { event, counts } = input;
  const forgotten = await context.pseudonymizer.forget({
    sql: pseudonymSqlOf(transaction),
    tenantId: transaction.tenantId,
    userId: input.userId,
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
  return ok(undefined);
}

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
): Promise<IResult<void, IRequestError>> {
  const { event, userId } = input;
  // First, in a transaction of its own, so the erasure below takes its locks in the order of a
  // reveal and of a person's own revocation: the mapping row or connection, then the subject lock.
  const found = await withPlatformEventTransaction(context, {
    tenantId: event.tenantId,
    work: async (transaction): Promise<IResult<string | undefined, IRequestError>> =>
      (await isDeliveryHandled(transaction, event.id))
        ? ok(undefined)
        : pseudonymOfErasedUser(context, transaction, userId),
  });
  if (!found.isOk) return found;
  const pseudonym = found.value;
  const erased = await withPlatformEventTransaction(context, {
    tenantId: event.tenantId,
    work: async (transaction): Promise<IResult<readonly string[], IRequestError>> => {
      if (await isDeliveryHandled(transaction, event.id)) return ok([]);
      const locked =
        pseudonym !== undefined && (await lockPseudonymMapping(transaction, pseudonym, "update"));
      const person = { userId, pseudonym: locked ? pseudonym : undefined };
      const steps = await runErasureSteps(context, transaction, person);
      if (!steps.isOk) return steps;
      const forgotten = await forgetPerson(context, transaction, {
        event,
        userId,
        counts: steps.value.counts,
      });
      if (!forgotten.isOk) return forgotten;
      return ok(steps.value.messageIds);
    },
  });
  if (!erased.isOk) return erased;
  context.logger.info("person erased", { tenantId: event.tenantId, eventId: event.id });
  await applyQueuedRelationships(context, { tenantId: event.tenantId, messageIds: erased.value });
  return ok(undefined);
}
