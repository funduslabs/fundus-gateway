import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";

/**
 * Applies the relationship changes a platform event queued right after its
 * commit, so they take effect before the dispatcher's next round; what
 * cannot be applied now stays with the outbox dispatcher, which retries.
 */
export async function applyQueuedRelationships(
  context: Pick<ApplicationContext, "outboxDispatcher" | "logger">,
  input: { readonly tenantId: string; readonly messageIds: readonly string[] },
): Promise<void> {
  if (input.messageIds.length === 0) return;
  try {
    const { applied } = await context.outboxDispatcher.applyQueuedRelationships(input);
    if (!applied) context.logger.info("relationships left to the outbox dispatcher");
  } catch (error) {
    context.logger.warn("relationships left to the outbox dispatcher", {
      reason: error instanceof Error ? error.message : String(error),
    });
  }
}
