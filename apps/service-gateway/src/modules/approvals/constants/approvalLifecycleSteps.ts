import { ok } from "@fundusstack/platform-sdk/core";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import { purgeApprovalRows } from "../repositories/purgeApprovalRows.ts";

/** What approvals contributes to the lifecycle (`lifecycleOrder`): the purge of its approval requests and decisions. */
export const approvalLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeApprovalRows(transaction, PURGE_BATCH_SIZE)),
};
