import { ok } from "@fundusstack/core";
import type { ModuleLifecycleSteps } from "../interfaces/ModuleLifecycleSteps.ts";
import { purgeBatchSize } from "./purgeBatchSize.ts";
import { purgeDataKeyRows } from "../repositories/purgeDataKeyRows.ts";

/** What the stored secrets contribute to the lifecycle (`lifecycleOrder`): the purge of their data keys. */
export const dataKeyLifecycleSteps: ModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeDataKeyRows(transaction, purgeBatchSize)),
};
