import { ok } from "@fundusstack/platform-sdk/core";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import { purgeVirtualServerRows } from "../repositories/purgeVirtualServerRows.ts";

/** What virtualServers contributes to the lifecycle (`lifecycleOrder`): the purge of its virtual servers. */
export const virtualServerLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) =>
    ok(await purgeVirtualServerRows(transaction, PURGE_BATCH_SIZE)),
};
