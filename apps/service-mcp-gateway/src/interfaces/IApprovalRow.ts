import type { approvalsRequest } from "../tables/approvalsRequest.ts";

/** A row of `approvals_request`. */
export type IApprovalRow = typeof approvalsRequest.$inferSelect;
