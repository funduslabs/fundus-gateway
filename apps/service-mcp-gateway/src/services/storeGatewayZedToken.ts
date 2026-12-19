import { withBackgroundTenantTransaction } from "../repositories/withBackgroundTenantTransaction.ts";
import type { IZedTokenStore } from "../interfaces/IZedTokenStore.ts";
import { updateGatewayZedToken } from "../repositories/updateGatewayZedToken.ts";

/**
 * Stores the ZedToken of an applied relationship write of the gateway
 * object with the tenant's gateway, in a transaction of the outbox
 * message's tenant; the dispatcher calls it.
 */
export const storeGatewayZedToken: IZedTokenStore = (context, input) =>
  withBackgroundTenantTransaction(context, {
    tenantId: input.tenantId,
    work: (transaction) =>
      updateGatewayZedToken(transaction, { id: input.resourceId, zedToken: input.zedToken }),
  });
