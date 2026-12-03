import { withPlatformEventTransaction } from "../../../shared/database/withPlatformEventTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { revokeConnectionsOfPerson } from "../../connections/index.ts";
import type { PlatformEvent } from "../interfaces/PlatformEvent.ts";
import { isDeliveryHandled } from "../repositories/isDeliveryHandled.ts";
import { recordDelivery } from "../repositories/recordDelivery.ts";

/**
 * `user.deactivated` (ADR 0032 §3): revokes the person's connections to
 * target systems, at the target where it offers revocation, and deletes
 * their tokens, each with `mcp_gateway.connection_revoked`. Grants, kill
 * switches and the pseudonym stay: the platform already refuses the person,
 * and a reactivated person keeps their access but connects again.
 */
export async function revokeDeactivatedConnections(
  context: ApplicationContext,
  input: { readonly event: PlatformEvent; readonly userId: string },
): Promise<void> {
  const { event, userId } = input;
  await withPlatformEventTransaction(context, {
    tenantId: event.tenantId,
    work: async (transaction) => {
      if (await isDeliveryHandled(transaction, event.id)) return;
      await revokeConnectionsOfPerson(context, transaction, { userId });
      await recordDelivery(transaction, { webhookId: event.id, eventType: event.type });
    },
  });
}
