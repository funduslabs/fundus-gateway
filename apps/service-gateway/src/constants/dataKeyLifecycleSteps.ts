import { ok } from "@fundusstack/platform-sdk/core";
import type { IModuleLifecycleSteps } from "../interfaces/IModuleLifecycleSteps.ts";
import { PURGE_BATCH_SIZE } from "./PURGE_BATCH_SIZE.ts";
import { purgeDataKeyRows } from "../repositories/purgeDataKeyRows.ts";

/** What the data keys contribute to the lifecycle (`lifecycleOrder`): the purge of the tenant's keys. */
export const dataKeyLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeDataKeyRows(transaction, PURGE_BATCH_SIZE)),
};
