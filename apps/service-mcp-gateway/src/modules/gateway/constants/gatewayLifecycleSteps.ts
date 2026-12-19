import { ok } from "@fundusstack/core";
import type { ModuleLifecycleSteps } from "../../../interfaces/ModuleLifecycleSteps.ts";
import { purgeBatchSize } from "../../../constants/purgeBatchSize.ts";
import { purgeGatewayRows } from "../repositories/purgeGatewayRows.ts";

/** What gateway contributes to the lifecycle (`lifecycleOrder`): the purge of its provisioned gateway. */
export const gatewayLifecycleSteps: ModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeGatewayRows(transaction, purgeBatchSize)),
};
