import type { approvalDefinitionChanges } from "../approvalConstants.ts";

/**
 * What an approval request approves, as it was when the request was
 * created: a server, or one tool definition.
 */
export type ApprovalSnapshot =
  | ServerApprovalSnapshot
  | ToolApprovalSnapshot
  | ReidentificationApprovalSnapshot;

/** A server's request: its URL, how it reaches its target system and the tools its discovery listed. */
export interface ServerApprovalSnapshot {
  /** The MCP endpoint. */
  readonly url: string;
  /** How the target system is reached. */
  readonly credentialMode: string;
  /**
   * The tools the approval covers, each with the definition approving pins;
   * `definition` is `null` in requests opened before pinning (ADR 0013 §6),
   * which pin nothing.
   */
  readonly tools: readonly (ApprovalSnapshotTool & {
    readonly definition: Readonly<Record<string, unknown>> | null;
    readonly definitionHash: string;
  })[];
}

/**
 * A tool's request (ADR 0013 §3): the tool, whether it was added or
 * changed, the pinned definition it replaces and the new one, and the names
 * of the members that differ, so the approver sees the diff.
 */
export interface ToolApprovalSnapshot {
  /** The server that serves the tool. */
  readonly serverId: string;
  /** The tool. */
  readonly tool: ApprovalSnapshotTool;
  /** `added` for a tool its server did not list when it was approved, `changed` for a new definition. */
  readonly change: (typeof approvalDefinitionChanges)[number];
  /** The definition last approved, `null` for an added tool. */
  readonly previous: ApprovalSnapshotDefinition | null;
  /** The definition to approve. */
  readonly current: ApprovalSnapshotDefinition;
  /** Top-level members whose value differs between `previous` and `current`, by name. */
  readonly changedFields: readonly string[];
}

/**
 * A re-identification's request (ADR 0003 §3.1): the audit records it
 * cites as the occasion the approver judges. The pseudonym is the subject.
 */
interface ReidentificationApprovalSnapshot {
  /** `aud_…`, as cited. */
  readonly auditRecordIds: readonly string[];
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

/** A tool definition as the server listed it, and its pinned hash. */
interface ApprovalSnapshotDefinition {
  /** Every member as the server listed it. */
  readonly definition: Readonly<Record<string, unknown>>;
  /** SHA-256 of its canonical form (ADR 0013 §1). */
  readonly definitionHash: string;
}
