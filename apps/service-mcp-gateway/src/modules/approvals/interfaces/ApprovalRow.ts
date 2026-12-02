import type { approvalsRequest } from "../tables/approvalsRequest.ts";

/** A row of `approvals_request`. */
export type ApprovalRow = typeof approvalsRequest.$inferSelect;
