import { attempt } from "@fundusstack/core";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { errorFieldsOf } from "../../../shared/telemetry/errorFieldsOf.ts";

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
  const outcome = await attempt(() => context.outboxDispatcher.applyQueuedRelationships(input));
  if (!outcome.isOk) {
    context.logger.warn("relationships left to the outbox dispatcher", errorFieldsOf(outcome.error));
  } else if (!outcome.value.applied) {
    context.logger.warn("relationships left to the outbox dispatcher");
  }
}
