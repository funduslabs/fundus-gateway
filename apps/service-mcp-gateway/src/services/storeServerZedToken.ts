import { withBackgroundTenantTransaction } from "../repositories/withBackgroundTenantTransaction.ts";
import type { IZedTokenStore } from "../interfaces/IZedTokenStore.ts";
import { recordGatewayZedToken } from "./recordGatewayZedToken.ts";
import { updateServerZedToken } from "../repositories/updateServerZedToken.ts";

/**
 * Stores the ZedToken of an applied relationship change of a server object
 * (its own relationships and those of its tools) with the server, and with
 * the tenant's gateway as the tenant's latest gateway write,
 * in one transaction of the outbox message's tenant; the dispatcher calls
 * it. A server removed before its change was applied has nothing to store
 * it with: its removal queued the deletion of the relationships after it.
 *
 * @param context - The database context of the background transaction.
 * @param input - The message's tenant, the server's ID as the resource and the ZedToken.
 * @returns Ok once stored, or the error of the transaction.
 */
export const storeServerZedToken: IZedTokenStore = (context, input) =>
  withBackgroundTenantTransaction(context, {
    tenantId: input.tenantId,
    work: async (transaction) => {
      await updateServerZedToken(transaction, { id: input.resourceId, zedToken: input.zedToken });
      return recordGatewayZedToken(transaction, input.zedToken);
    },
  });
