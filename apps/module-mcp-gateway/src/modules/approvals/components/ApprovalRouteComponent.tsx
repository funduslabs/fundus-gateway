import { useParams } from "@tanstack/react-router";
import { ApprovalPage } from "./ApprovalPage.tsx";

/**
 * `/mcp-gateway/approvals/$approvalId`.
 * @returns The page of the approval in the path.
 */
export function ApprovalRouteComponent() {
  const { approvalId = "" } = useParams({ strict: false });
  return <ApprovalPage approvalId={approvalId} />;
}
