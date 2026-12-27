import { ok } from "@fundusstack/platform-sdk/core";
import { withBackgroundTenantTransaction } from "../repositories/withBackgroundTenantTransaction.ts";
import type { IZedTokenStore } from "../interfaces/IZedTokenStore.ts";
import { recordGatewayZedToken } from "./recordGatewayZedToken.ts";
import { recordServerZedToken } from "./recordServerZedToken.ts";
import { findKillSwitch } from "../repositories/findKillSwitch.ts";
import { markKillSwitchReleased } from "../repositories/markKillSwitchReleased.ts";

/**
 * Completes a release once SpiceDB applied the deletion of the kill
 * switch's relationships, whoever applied it (the request or the outbox
 * dispatcher): in one transaction, stores the ZedToken with its server,
 * if it has one, and the tenant's gateway and marks it
 * `released`. A kill switch gone with its server leaves the token to the
 * gateway alone.
 *
 * @param context - The database context of the background transaction.
 * @param input - The message's tenant, the kill switch's ID as the resource and the ZedToken.
 * @returns Ok once stored, or the error of the transaction.
 */
export const storeKillSwitchZedToken: IZedTokenStore = (context, input) =>
  withBackgroundTenantTransaction(context, {
    tenantId: input.tenantId,
    work: async (transaction) => {
      const row = await findKillSwitch(transaction, { killSwitchId: input.resourceId });
      const recorded =
        row === undefined || row.serverId === null
          ? await recordGatewayZedToken(transaction, input.zedToken)
          : // The server row first, then the kill switch: the order of a server removal's cascade.
            await recordServerZedToken(transaction, { serverId: row.serverId, zedToken: input.zedToken });
      if (!recorded.isOk) return recorded;
      if (row !== undefined) await markKillSwitchReleased(transaction, row.id);
      return ok(undefined);
    },
  });
