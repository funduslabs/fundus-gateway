import { ok } from "@fundusstack/core";
import type { ModuleLifecycleSteps } from "../../../interfaces/ModuleLifecycleSteps.ts";
import { purgeBatchSize } from "../../../constants/purgeBatchSize.ts";
import { purgeVirtualServerRows } from "../repositories/purgeVirtualServerRows.ts";

/** What virtualServers contributes to the lifecycle (`lifecycleOrder`): the purge of its virtual servers. */
export const virtualServerLifecycleSteps: ModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeVirtualServerRows(transaction, purgeBatchSize)),
};
