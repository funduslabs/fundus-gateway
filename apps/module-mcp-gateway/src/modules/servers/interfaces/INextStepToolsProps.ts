import type { Tool } from "@fundusstack/mcp-gateway-sdk";
import type { UseQueryResult } from "@tanstack/react-query";

/** The tools of an approved server, and what the session may do. */
export interface INextStepToolsProps {
  /** The query of the server's tools. */
  readonly tools: UseQueryResult<readonly Tool[]>;
  /** Whether the session may approve servers. */
  readonly mayApprove: boolean;
  /** Whether the session may manage servers. */
  readonly mayManage: boolean;
}
