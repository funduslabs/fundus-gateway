import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IRequestContext } from "../interfaces/IRequestContext.ts";
import { relationshipsNotApplied } from "../errors/relationshipsNotApplied.ts";

/**
 * How often the gateway asks the outbox to apply a change. A message
 * another replica's dispatcher processes at the same moment can read as
 * not applied once, though it was; asking again sees it processed. A
 * change that failed stays in backoff and reads as not applied each time.
 */
const APPLY_ATTEMPTS = 3;

/**
 * Applies the relationship change of a committed state change right away
 * and stores its ZedToken, for changes that answer only once they are in
 * effect (.docs/api.md rule 7): grants, revocations and kill switches. When
 * it could not be applied, the outbox dispatcher keeps it and the request
 * fails with `503` `relationships_not_applied`, which the error handler logs.
 *
 * @param context - The request context: its outbox dispatcher and the caller's tenant.
 * @param messageIds - The IDs of the outbox messages the change queued.
 * @returns Ok once the change is in effect, the `relationships_not_applied` error after three attempts otherwise.
 */
export async function applyRelationshipsInEffect(
  context: IRequestContext,
  messageIds: readonly string[],
): Promise<IResult<void, IRequestError>> {
  for (let attempt = 1; attempt <= APPLY_ATTEMPTS; attempt += 1) {
    const { isApplied } = await context.outboxDispatcher.applyQueuedRelationships({
      tenantId: context.caller.tenantId,
      messageIds,
    });
    if (isApplied) return ok(undefined);
  }
  return err(relationshipsNotApplied());
}
