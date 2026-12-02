import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { relationshipsNotApplied } from "../relationshipsNotApplied.ts";

/**
 * How often the gateway asks the outbox to apply a grant's change. A
 * message another replica's dispatcher processes at the same moment can
 * read as not applied once, though it was; asking again sees it processed.
 * A change that failed stays in backoff and reads as not applied each time.
 */
const APPLY_ATTEMPTS = 3;

/**
 * Applies the relationship change of a committed grant or revocation right
 * away and stores its ZedToken. A grant or revocation answers only once it
 * is in effect (docs/api.md rule 7): when it could not be applied, the
 * outbox dispatcher keeps it and the request fails with `503`.
 */
export async function applyGrantRelationships(
  context: RequestContext,
  messageIds: readonly string[],
): Promise<void> {
  for (let attempt = 1; attempt <= APPLY_ATTEMPTS; attempt += 1) {
    const { applied } = await context.outboxDispatcher.applyQueuedRelationships({
      tenantId: context.caller.tenantId,
      messageIds,
    });
    if (applied) return;
  }
  context.logger.warn("grant relationships left to the outbox dispatcher");
  throw relationshipsNotApplied();
}
