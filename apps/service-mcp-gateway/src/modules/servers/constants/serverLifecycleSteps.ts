import { ok } from "@fundusstack/platform-sdk/core";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import { purgeServerRows } from "../repositories/purgeServerRows.ts";

/** What servers contributes to the lifecycle (`lifecycleOrder`): the purge of its servers, tools and definition checks. */
export const serverLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeServerRows(transaction, PURGE_BATCH_SIZE)),
};
