import { ok } from "@fundusstack/platform-sdk/core";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import { purgeAuditRows } from "../repositories/purgeAuditRows.ts";

/** What audit contributes to the lifecycle (`lifecycleOrder`): the purge of its audit records. */
export const auditLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeAuditRows(transaction, PURGE_BATCH_SIZE)),
};
