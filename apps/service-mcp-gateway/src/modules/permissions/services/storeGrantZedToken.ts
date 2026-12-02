import { withBackgroundTenantTransaction } from "../../../shared/database/withBackgroundTenantTransaction.ts";
import type { ZedTokenStore } from "../../../shared/outbox/interfaces/ZedTokenStore.ts";
import { storeGatewayZedToken } from "../../gateway/index.ts";
import { storeServerZedToken } from "../../servers/index.ts";
import { deleteRevokedGrant } from "../repositories/deleteRevokedGrant.ts";

/**
 * Completes a revocation once SpiceDB applied the deletion of the grant's
 * relationship, whoever applied it (the request or the outbox dispatcher):
 * deletes the revoked grant and stores the ZedToken with its server and the
 * tenant's gateway (ADR 0001 §8). A grant deleted already, by a repeated
 * revocation or with its server, leaves the token to the gateway alone.
 */
export const storeGrantZedToken: ZedTokenStore = async (context, input) => {
  const serverId = await withBackgroundTenantTransaction(context, {
    tenantId: input.tenantId,
    work: (transaction) => deleteRevokedGrant(transaction, input.resourceId),
  });
  await (serverId === undefined
    ? storeGatewayZedToken(context, { ...input, resourceId: input.tenantId })
    : storeServerZedToken(context, { ...input, resourceId: serverId }));
};
