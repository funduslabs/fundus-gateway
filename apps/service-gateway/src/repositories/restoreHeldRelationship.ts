import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { and, eq, isNull } from "drizzle-orm";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import type { IHeldRelationshipChange } from "../interfaces/IHeldRelationshipChange.ts";
import { outboxMessage } from "../tables/outboxMessage.ts";
import { withOutboxDispatcherTransaction } from "./withOutboxDispatcherTransaction.ts";

/**
 * Gives a relationship change that `expediteHeldRelationship` made due, and
 * that failed once more, its attempts and its next attempt back, so early
 * attempts neither bring it closer to `dead` nor delay its retries. A change
 * that was delivered, that a replica holds or that was tried again since is
 * left alone.
 *
 * @param context - The database context whose pool runs the transaction.
 * @param held - The change as it was before it was made due.
 * @returns Nothing, or the error of the transaction.
 */
export function restoreHeldRelationship(
  context: IDatabaseContext,
  held: IHeldRelationshipChange,
): Promise<IResult<void, IRequestError>> {
  return withOutboxDispatcherTransaction(context, async (database) => {
    await database
      .update(outboxMessage)
      .set({ attempts: held.attempts, availableAt: held.availableAt })
      .where(
        and(
          eq(outboxMessage.tenantId, held.tenantId),
          eq(outboxMessage.id, held.id),
          eq(outboxMessage.status, "pending"),
          eq(outboxMessage.attempts, held.attempts + 1),
          isNull(outboxMessage.lockedUntil),
        ),
      );
    return ok(undefined);
  });
}
