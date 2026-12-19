import { ok } from "@fundusstack/core";
import type { IModuleLifecycleSteps } from "../interfaces/IModuleLifecycleSteps.ts";
import { PURGE_BATCH_SIZE } from "./PURGE_BATCH_SIZE.ts";
import { purgeDataKeyRows } from "../repositories/purgeDataKeyRows.ts";

/** What the stored secrets contribute to the lifecycle (`lifecycleOrder`): the purge of their data keys. */
export const dataKeyLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeDataKeyRows(transaction, PURGE_BATCH_SIZE)),
};
