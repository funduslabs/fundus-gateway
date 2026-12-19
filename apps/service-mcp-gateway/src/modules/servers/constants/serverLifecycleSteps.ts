import { ok } from "@fundusstack/core";
import type { ModuleLifecycleSteps } from "../../../interfaces/ModuleLifecycleSteps.ts";
import { purgeBatchSize } from "../../../constants/purgeBatchSize.ts";
import { purgeServerRows } from "../repositories/purgeServerRows.ts";

/** What servers contributes to the lifecycle (`lifecycleOrder`): the purge of its servers, tools and definition checks. */
export const serverLifecycleSteps: ModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeServerRows(transaction, purgeBatchSize)),
};
