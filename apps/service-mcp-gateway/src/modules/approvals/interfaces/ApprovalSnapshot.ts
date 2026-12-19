import type { ServerApprovalSnapshot } from "./ServerApprovalSnapshot.ts";
import type { ToolApprovalSnapshot } from "./ToolApprovalSnapshot.ts";
import type { ReidentificationApprovalSnapshot } from "./ReidentificationApprovalSnapshot.ts";

/**
 * What an approval request approves, as it was when the request was
 * created: a server, or one tool definition.
 */
export type ApprovalSnapshot =
  | ServerApprovalSnapshot
  | ToolApprovalSnapshot
  | ReidentificationApprovalSnapshot;
