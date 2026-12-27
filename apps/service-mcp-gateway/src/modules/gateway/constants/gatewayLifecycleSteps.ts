import { ok } from "@fundusstack/platform-sdk/core";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import { purgeGatewayRows } from "../repositories/purgeGatewayRows.ts";

/** What gateway contributes to the lifecycle (`lifecycleOrder`): the purge of its provisioned gateway. */
export const gatewayLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeGatewayRows(transaction, PURGE_BATCH_SIZE)),
};
