import { withBackgroundTenantTransaction } from "../../../shared/database/withBackgroundTenantTransaction.ts";
import type { ZedTokenStore } from "../../../shared/outbox/interfaces/ZedTokenStore.ts";
import { recordGatewayZedToken } from "../../gateway/services/recordGatewayZedToken.ts";
import { updateServerZedToken } from "../repositories/updateServerZedToken.ts";

/**
 * Stores the ZedToken of an applied relationship change of a server object
 * (its own relationships and those of its tools) with the server, and with
 * the tenant's gateway as the tenant's latest gateway write,
 * in one transaction of the outbox message's tenant; the dispatcher calls
 * it. A server removed before its change was applied has nothing to store
 * it with: its removal queued the deletion of the relationships after it.
 */
export const storeServerZedToken: ZedTokenStore = (context, input) =>
  withBackgroundTenantTransaction(context, {
    tenantId: input.tenantId,
    work: async (transaction) => {
      await updateServerZedToken(transaction, { id: input.resourceId, zedToken: input.zedToken });
      return recordGatewayZedToken(transaction, input.zedToken);
    },
  });
