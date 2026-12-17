import { withBackgroundTenantTransactionThrowing } from "../../../shared/database/withBackgroundTenantTransactionThrowing.ts";
import type { ZedTokenStore } from "../../../shared/outbox/interfaces/ZedTokenStore.ts";
import { recordGatewayZedToken } from "../../gateway/index.ts";
import { recordServerZedToken } from "../../servers/index.ts";
import { findKillSwitch } from "../repositories/findKillSwitch.ts";
import { markKillSwitchReleased } from "../repositories/markKillSwitchReleased.ts";

/**
 * Completes a release once SpiceDB applied the deletion of the kill
 * switch's relationships, whoever applied it (the request or the outbox
 * dispatcher): in one transaction, stores the ZedToken with its server,
 * if it has one, and the tenant's gateway and marks it
 * `released`. A kill switch gone with its server leaves the token to the
 * gateway alone.
 */
export const storeKillSwitchZedToken: ZedTokenStore = (context, input) =>
  withBackgroundTenantTransactionThrowing(context, {
    tenantId: input.tenantId,
    work: async (transaction) => {
      const row = await findKillSwitch(transaction, { killSwitchId: input.resourceId });
      if (row === undefined || row.serverId === null) {
        await recordGatewayZedToken(transaction, input.zedToken);
      } else {
        // The server row first, then the kill switch: the order of a server removal's cascade.
        await recordServerZedToken(transaction, { serverId: row.serverId, zedToken: input.zedToken });
      }
      if (row !== undefined) await markKillSwitchReleased(transaction, row.id);
    },
  });
