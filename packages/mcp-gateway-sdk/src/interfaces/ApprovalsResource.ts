import type { IResult } from "@fundusstack/core";
import type { ApiError, ListOperations, RequestOptions, SortedListInput } from "@fundusstack/api-client";
import type { Approval } from "./Approval.ts";
import type { ApprovalDecisionOptions } from "./ApprovalDecisionOptions.ts";
import type { ApprovalFilter } from "./ApprovalFilter.ts";
import type { ApprovalRejectionOptions } from "./ApprovalRejectionOptions.ts";

/**
 * The tenant's approval requests, `/v1/approvals`: read with
 * `mcp-gateway.manage_servers` or `mcp-gateway.approve_servers`, decided
 * with `mcp-gateway.approve_servers`. `list` and `page` take
 * `{ filter?, sort?, pageSize? }`; sort field `createdAt`, newest first by default.
 */
export interface ApprovalsResource extends ListOperations<SortedListInput<ApprovalFilter>, Approval> {
  /** `GET /v1/approvals/{id}`: one request with its snapshot and decisions; `404` when it is missing or not readable. */
  readonly get: (id: string, options?: RequestOptions) => Promise<IResult<Approval, ApiError>>;
  /** `POST /v1/approvals/{id}/approve`: approves it, which approves its server; `409` once it is closed. */
  readonly approve: (id: string, options?: ApprovalDecisionOptions) => Promise<IResult<Approval, ApiError>>;
  /** `POST /v1/approvals/{id}/reject`: rejects it with a reason, which rejects its server; `409` once it is closed. */
  readonly reject: (id: string, options: ApprovalRejectionOptions) => Promise<IResult<Approval, ApiError>>;
}
