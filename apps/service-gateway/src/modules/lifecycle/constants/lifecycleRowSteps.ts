import { ok } from "@fundusstack/platform-sdk/core";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import { purgeLifecycleRows } from "../repositories/purgeLifecycleRows.ts";

/** What lifecycle contributes to its own steps (`lifecycleOrder`): the purge of its tenant state and handled deliveries. */
export const lifecycleRowSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeLifecycleRows(transaction, PURGE_BATCH_SIZE)),
};
