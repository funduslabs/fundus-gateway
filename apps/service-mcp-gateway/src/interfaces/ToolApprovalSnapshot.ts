import type { approvalDefinitionChanges } from "../constants/approvalDefinitionChanges.ts";
import type { ApprovalSnapshotTool } from "./ApprovalSnapshotTool.ts";
import type { ApprovalSnapshotDefinition } from "./ApprovalSnapshotDefinition.ts";

/**
 * A tool's request: the tool, whether it was added or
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
