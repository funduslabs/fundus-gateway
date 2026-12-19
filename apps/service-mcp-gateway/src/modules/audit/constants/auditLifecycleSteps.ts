import { ok } from "@fundusstack/core";
import type { ModuleLifecycleSteps } from "../../../interfaces/ModuleLifecycleSteps.ts";
import { purgeBatchSize } from "../../../constants/purgeBatchSize.ts";
import { purgeAuditRows } from "../repositories/purgeAuditRows.ts";

/** What audit contributes to the lifecycle (`lifecycleOrder`): the purge of its audit records. */
export const auditLifecycleSteps: ModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeAuditRows(transaction, purgeBatchSize)),
};
