import { ok } from "@fundusstack/platform-sdk/core";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import { purgeSettingChangeRows } from "../repositories/purgeSettingChangeRows.ts";

/** What settings contributes to the lifecycle (`lifecycleOrder`): the purge of the record of its changes. */
export const settingsLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) =>
    ok(await purgeSettingChangeRows(transaction, PURGE_BATCH_SIZE)),
};
