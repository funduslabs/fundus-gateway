import { ok } from "@fundusstack/core";
import type { ModuleLifecycleSteps } from "../../../interfaces/ModuleLifecycleSteps.ts";
import { purgeBatchSize } from "../../../constants/purgeBatchSize.ts";
import { purgeLifecycleRows } from "../repositories/purgeLifecycleRows.ts";

/** What lifecycle contributes to its own steps (`lifecycleOrder`): the purge of its tenant state and handled deliveries. */
export const lifecycleRowSteps: ModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeLifecycleRows(transaction, purgeBatchSize)),
};
