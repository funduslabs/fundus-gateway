import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import type { IExpediteHeldRelationshipArgs } from "../interfaces/IExpediteHeldRelationshipArgs.ts";
import type { IGatewayTransaction } from "../interfaces/IGatewayTransaction.ts";
import type { IHeldRelationshipChange } from "../interfaces/IHeldRelationshipChange.ts";
import { outboxMessage } from "../tables/outboxMessage.ts";
import { withOutboxDispatcherTransaction } from "./withOutboxDispatcherTransaction.ts";

/**
 * Makes the oldest pending relationship change of a tenant due now when it
 * waits in backoff and so holds up the given younger ones. The queue order
 * stays as it is. A change that is one of the given ones, that a replica
 * holds or whose next failure would make it `dead` is left alone.
 *
 * @param context - The database context whose pool runs the transaction.
 * @param input - The tenant, the messages that wait and the attempts a message has.
 * @returns The change as it was before, undefined when none was made due, or the error of the transaction.
 */
export function expediteHeldRelationship(
  context: IDatabaseContext,
  input: IExpediteHeldRelationshipArgs,
): Promise<IResult<IHeldRelationshipChange | undefined, IRequestError>> {
  return withOutboxDispatcherTransaction(context, async (database) => {
    const oldest = await findOldestRelationship(database, input.tenantId);
    if (oldest === undefined || !oldest.isInBackoff) return ok(undefined);
    if (input.messageIds.includes(oldest.id) || oldest.attempts + 1 >= input.maxAttempts) {
      return ok(undefined);
    }
    await database
      .update(outboxMessage)
      .set({ availableAt: sql`now()` })
      .where(and(eq(outboxMessage.tenantId, input.tenantId), eq(outboxMessage.id, oldest.id)));
    const { id, attempts, availableAt } = oldest;
    return ok({ tenantId: input.tenantId, id, attempts, availableAt });
  });
}

/** The oldest pending relationship change of a tenant, locked, and whether it waits in backoff. */
async function findOldestRelationship(
  database: IGatewayTransaction,
  tenantId: string,
): Promise<(Omit<IHeldRelationshipChange, "tenantId"> & { readonly isInBackoff: boolean }) | undefined> {
  const [row] = await database
    .select({
      id: outboxMessage.id,
      attempts: outboxMessage.attempts,
      availableAt: outboxMessage.availableAt,
      isInBackoff: sql<boolean>`${outboxMessage.lockedUntil} is null and ${outboxMessage.availableAt} > now()`,
    })
    .from(outboxMessage)
    .where(
      and(
        eq(outboxMessage.tenantId, tenantId),
        eq(outboxMessage.status, "pending"),
        inArray(sql`${outboxMessage.payload}->>'kind'`, ["relationshipWrite", "relationshipDelete"]),
      ),
    )
    .orderBy(asc(outboxMessage.position))
    .limit(1)
    .for("update");
  return row;
}
