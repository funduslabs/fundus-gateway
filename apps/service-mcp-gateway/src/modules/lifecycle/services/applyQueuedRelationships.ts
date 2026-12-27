import { attempt } from "@fundusstack/platform-sdk/core";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";

/**
 * Applies the relationship changes a platform event queued right after its
 * commit, so they take effect before the dispatcher's next round; what
 * cannot be applied now stays with the outbox dispatcher, which retries.
 *
 * @param context - The outbox dispatcher and the logger, which warns when the changes are left to the dispatcher.
 * @param input - The event's tenant ID and the IDs of the outbox messages it queued; none applies nothing.
 */
export async function applyQueuedRelationships(
  context: Pick<IApplicationContext, "outboxDispatcher" | "logger">,
  input: { readonly tenantId: string; readonly messageIds: readonly string[] },
): Promise<void> {
  if (input.messageIds.length === 0) return;
  const outcome = await attempt(() => context.outboxDispatcher.applyQueuedRelationships(input));
  if (!outcome.isOk) {
    context.logger.warn("relationships left to the outbox dispatcher", errorFieldsOf(outcome.error));
  } else if (!outcome.value.isApplied) {
    context.logger.warn("relationships left to the outbox dispatcher");
  }
}
