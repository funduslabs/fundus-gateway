import type { IResult } from "@fundusstack/platform-sdk/core";
import type {
  IApiError,
  IListOperations,
  IRequestSettings,
  ISortedListSelection,
} from "@fundusstack/platform-sdk/api";
import type { IApproval } from "./IApproval.ts";
import type { IApproveApprovalArgs } from "./IApproveApprovalArgs.ts";
import type { IApprovalFilter } from "./IApprovalFilter.ts";
import type { IRejectApprovalArgs } from "./IRejectApprovalArgs.ts";

/**
 * The tenant's approval requests, `/v1/approvals`: read with
 * `mcp-gateway.manage_servers` or `mcp-gateway.approve_servers`, decided
 * with `mcp-gateway.approve_servers`. `list` and `page` take
 * `{ filter?, sort?, pageSize? }`; sort field `createdAt`, newest first by default.
 */
export interface IApprovalsResource extends IListOperations<
  ISortedListSelection<IApprovalFilter>,
  IApproval
> {
  /** `GET /v1/approvals/{id}`: one request with its snapshot and decisions; `404` when it is missing or not readable. */
  readonly get: (id: string, options?: IRequestSettings) => Promise<IResult<IApproval, IApiError>>;
  /** `POST /v1/approvals/{id}/approve`: approves it, which approves its server; `409` once it is closed. */
  readonly approve: (id: string, options?: IApproveApprovalArgs) => Promise<IResult<IApproval, IApiError>>;
  /** `POST /v1/approvals/{id}/reject`: rejects it with a reason, which rejects its server; `409` once it is closed. */
  readonly reject: (id: string, options: IRejectApprovalArgs) => Promise<IResult<IApproval, IApiError>>;
}
