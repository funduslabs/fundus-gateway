import { withBackgroundTenantTransaction } from "../../../shared/database/withBackgroundTenantTransaction.ts";
import type { ZedTokenStore } from "../../../shared/outbox/interfaces/ZedTokenStore.ts";
import { updateServerZedToken } from "../repositories/updateServerZedToken.ts";

/**
 * Stores the ZedToken of an applied relationship write of a server object
 * (its own links and those of its tools) with the server, in a transaction
 * of the outbox message's tenant; the dispatcher calls it. A server removed
 * before its write was applied has nothing to store it with: its removal
 * queued the deletion of the relationships after the write.
 */
export const storeServerZedToken: ZedTokenStore = (context, input) =>
  withBackgroundTenantTransaction(context, {
    tenantId: input.tenantId,
    work: async (transaction) => {
      await updateServerZedToken(transaction, { id: input.resourceId, zedToken: input.zedToken });
    },
  });
