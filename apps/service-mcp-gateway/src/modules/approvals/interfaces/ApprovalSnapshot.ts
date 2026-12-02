/**
 * What an approval request approves, as it was when the request was
 * created: for a server its URL, how it reaches its target system and the
 * tools its discovery listed.
 */
export interface ApprovalSnapshot {
  /** The MCP endpoint. */
  readonly url: string;
  /** How the target system is reached. */
  readonly credentialMode: string;
  /** The tools the approval covers. */
  readonly tools: readonly ApprovalSnapshotTool[];
}

/** One tool an approval covers. */
interface ApprovalSnapshotTool {
  /** `tol_…`. */
  readonly id: string;
  /** The tool's name at the server. */
  readonly name: string;
  /** The name clients see. */
  readonly exposedName: string;
}
