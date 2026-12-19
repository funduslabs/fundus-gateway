import type { InferSelectModel } from "drizzle-orm";
import type { approvalsRequest } from "../tables/approvalsRequest.ts";

/** A row of `approvals_request`. */
export interface IApprovalRow extends InferSelectModel<typeof approvalsRequest> {}
