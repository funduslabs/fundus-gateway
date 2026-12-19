import { ok } from "@fundusstack/core";
import type { ModuleLifecycleSteps } from "../../../interfaces/ModuleLifecycleSteps.ts";
import { purgeBatchSize } from "../../../constants/purgeBatchSize.ts";
import { purgeApprovalRows } from "../repositories/purgeApprovalRows.ts";

/** What approvals contributes to the lifecycle (`lifecycleOrder`): the purge of its approval requests and decisions. */
export const approvalLifecycleSteps: ModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeApprovalRows(transaction, purgeBatchSize)),
};
