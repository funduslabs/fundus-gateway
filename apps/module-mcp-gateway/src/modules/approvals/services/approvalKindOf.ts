import type { IApproval } from "@fundusstack/mcp-gateway-sdk";
import type { ApprovalKind } from "../interfaces/ApprovalKind.ts";

/**
 * The kind of a request: a server, a changed definition or a new tool.
 * @param approval The request.
 * @returns Its kind.
 */
export function approvalKindOf(approval: IApproval): ApprovalKind {
  if (!("tool" in approval.snapshot)) return "server";
  return approval.snapshot.change;
}
