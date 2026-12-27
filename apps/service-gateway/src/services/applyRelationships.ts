import type { IRequestContext } from "../interfaces/IRequestContext.ts";

/**
 * Applies the relationship changes a committed state change queued right
 * away, so the next request is authorised with them; what fails stays for
 * the outbox dispatcher.
 *
 * @param context - The request context: its outbox dispatcher, the caller's tenant and the logger that warns.
 * @param messageIds - The IDs of the outbox messages the change queued; none applies nothing.
 */
export async function applyRelationships(
  context: IRequestContext,
  messageIds: readonly string[],
): Promise<void> {
  if (messageIds.length === 0) return;
  const { isApplied } = await context.outboxDispatcher.applyQueuedRelationships({
    tenantId: context.caller.tenantId,
    messageIds,
  });
  if (!isApplied) context.logger.warn("server relationships left to the outbox dispatcher");
}
