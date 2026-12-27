import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withPlatformEventTransaction } from "../../../repositories/withPlatformEventTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import type { IPlatformEvent } from "../interfaces/IPlatformEvent.ts";
import { isDeliveryHandled } from "../repositories/isDeliveryHandled.ts";
import { recordDelivery } from "../repositories/recordDelivery.ts";

/**
 * `user.deactivated`: revokes the person's connections to
 * target systems, at the target where it offers revocation, and deletes
 * their tokens, each with `mcp-gateway.connection.revoked`. Grants, kill
 * switches and the pseudonym stay: the platform already refuses the person,
 * and a reactivated person keeps their access but connects again.
 *
 * @param context - The application context, whose lifecycle revokes the connections.
 * @param input - The platform event and the ID of the deactivated user.
 * @returns Nothing once the connections are revoked or the delivery was handled before, or the revocation's error.
 */
export async function revokeDeactivatedConnections(
  context: IApplicationContext,
  input: { readonly event: IPlatformEvent; readonly userId: string },
): Promise<IResult<void, IRequestError>> {
  const { event, userId } = input;
  return withPlatformEventTransaction(context, {
    tenantId: event.tenantId,
    work: async (transaction): Promise<IResult<void, IRequestError>> => {
      if (await isDeliveryHandled(transaction, event.id)) return ok(undefined);
      const revoked = await context.lifecycle.revokeConnectionsOfPerson(context, transaction, { userId });
      if (!revoked.isOk) return revoked;
      await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
      return ok(undefined);
    },
  });
}
