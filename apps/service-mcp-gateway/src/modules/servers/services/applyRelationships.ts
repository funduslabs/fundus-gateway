import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";

/**
 * Applies the relationship changes a committed state change queued right
 * away, so the next request is authorised with them; what fails stays for
 * the outbox dispatcher (ADR 0006 §7).
 */
export async function applyRelationships(
  context: RequestContext,
  messageIds: readonly string[],
): Promise<void> {
  if (messageIds.length === 0) return;
  const { applied } = await context.outboxDispatcher.applyQueuedRelationships({
    tenantId: context.caller.tenantId,
    messageIds,
  });
  if (!applied) context.logger.warn("server relationships left to the outbox dispatcher");
}
