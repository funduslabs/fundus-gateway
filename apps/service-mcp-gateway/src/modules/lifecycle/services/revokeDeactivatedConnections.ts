import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { withPlatformEventTransaction } from "../../../shared/database/withPlatformEventTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { revokeConnectionsOfPerson } from "../../connections/services/revokeConnectionsOfPerson.ts";
import type { PlatformEvent } from "../interfaces/PlatformEvent.ts";
import { isDeliveryHandled } from "../repositories/isDeliveryHandled.ts";
import { recordDelivery } from "../repositories/recordDelivery.ts";

/**
 * `user.deactivated`: revokes the person's connections to
 * target systems, at the target where it offers revocation, and deletes
 * their tokens, each with `mcp-gateway.connection.revoked`. Grants, kill
 * switches and the pseudonym stay: the platform already refuses the person,
 * and a reactivated person keeps their access but connects again.
 */
export async function revokeDeactivatedConnections(
  context: ApplicationContext,
  input: { readonly event: PlatformEvent; readonly userId: string },
): Promise<IResult<void, RequestError>> {
  const { event, userId } = input;
  return withPlatformEventTransaction(context, {
    tenantId: event.tenantId,
    work: async (transaction): Promise<IResult<void, RequestError>> => {
      if (await isDeliveryHandled(transaction, event.id)) return ok(undefined);
      const revoked = await revokeConnectionsOfPerson(context, transaction, { userId });
      if (!revoked.isOk) return revoked;
      await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
      return ok(undefined);
    },
  });
}
