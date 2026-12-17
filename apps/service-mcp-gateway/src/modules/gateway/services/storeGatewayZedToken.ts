import { withBackgroundTenantTransactionThrowing } from "../../../shared/database/withBackgroundTenantTransactionThrowing.ts";
import type { ZedTokenStore } from "../../../shared/outbox/interfaces/ZedTokenStore.ts";
import { updateGatewayZedToken } from "../repositories/updateGatewayZedToken.ts";

/**
 * Stores the ZedToken of an applied relationship write of the gateway
 * object with the tenant's gateway, in a transaction of the outbox
 * message's tenant; the dispatcher calls it.
 */
export const storeGatewayZedToken: ZedTokenStore = (context, input) =>
  withBackgroundTenantTransactionThrowing(context, {
    tenantId: input.tenantId,
    work: (transaction) =>
      updateGatewayZedToken(transaction, { id: input.resourceId, zedToken: input.zedToken }),
  });
