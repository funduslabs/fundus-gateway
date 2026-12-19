import type { IServerApprovalSnapshot } from "./IServerApprovalSnapshot.ts";
import type { IToolApprovalSnapshot } from "./IToolApprovalSnapshot.ts";
import type { IReidentificationApprovalSnapshot } from "./IReidentificationApprovalSnapshot.ts";

/**
 * What an approval request approves, as it was when the request was
 * created: a server, or one tool definition.
 */
export type IApprovalSnapshot =
  | IServerApprovalSnapshot
  | IToolApprovalSnapshot
  | IReidentificationApprovalSnapshot;
