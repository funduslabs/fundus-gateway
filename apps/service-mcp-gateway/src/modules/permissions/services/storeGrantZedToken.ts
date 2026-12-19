import { ok } from "@fundusstack/core";
import { withBackgroundTenantTransaction } from "../../../shared/database/withBackgroundTenantTransaction.ts";
import type { ZedTokenStore } from "../../../shared/outbox/interfaces/ZedTokenStore.ts";
import { recordGatewayZedToken } from "../../gateway/services/recordGatewayZedToken.ts";
import { recordServerZedToken } from "../../servers/services/recordServerZedToken.ts";
import { deleteRevokedGrant } from "../repositories/deleteRevokedGrant.ts";
import { findGrant } from "../repositories/findGrant.ts";

/**
 * Completes a revocation once SpiceDB applied the deletion of the grant's
 * relationship, whoever applied it (the request or the outbox dispatcher):
 * in one transaction, stores the ZedToken with the grant's server and the
 * tenant's gateway and deletes the revoked grant. A grant
 * deleted already, by a repeated revocation or with its server, leaves the
 * token to the gateway alone.
 */
export const storeGrantZedToken: ZedTokenStore = (context, input) =>
  withBackgroundTenantTransaction(context, {
    tenantId: input.tenantId,
    work: async (transaction) => {
      const grant = await findGrant(transaction, { permissionId: input.resourceId });
      if (grant === undefined || grant.revokedAt === null) {
        return recordGatewayZedToken(transaction, input.zedToken);
      }
      // The server row first, then the grant: the order of a server removal's cascade.
      const recorded = await recordServerZedToken(transaction, {
        serverId: grant.serverId,
        zedToken: input.zedToken,
      });
      if (!recorded.isOk) return recorded;
      await deleteRevokedGrant(transaction, grant.id);
      return ok(undefined);
    },
  });
