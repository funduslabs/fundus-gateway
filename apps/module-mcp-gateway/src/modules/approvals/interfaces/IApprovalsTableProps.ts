import type { Approval } from "@fundusstack/mcp-gateway-sdk";

/** The requests of a page of the inbox. */
export interface IApprovalsTableProps {
  /** The requests. */
  readonly rows: readonly Approval[];
  /** Whether the requests are still being read. */
  readonly isLoading: boolean;
}
