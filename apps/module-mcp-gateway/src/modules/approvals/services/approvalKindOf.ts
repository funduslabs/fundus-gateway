import type { IApproval } from "@fundusstack/mcp-gateway-sdk";
import type { IApprovalKind } from "../interfaces/IApprovalKind.ts";

/**
 * The kind of a request: a server, a changed definition or a new tool.
 * @param approval The request.
 * @returns Its kind.
 */
export function approvalKindOf(approval: IApproval): IApprovalKind {
  if (!("tool" in approval.snapshot)) return "server";
  return approval.snapshot.change;
}
