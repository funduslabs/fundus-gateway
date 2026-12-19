import type { IApproval } from "@fundusstack/mcp-gateway-sdk";

/** The requests of a page of the inbox. */
export interface IApprovalsTableProps {
  /** The requests. */
  readonly rows: readonly IApproval[];
  /** Whether the requests are still being read. */
  readonly isLoading: boolean;
}
