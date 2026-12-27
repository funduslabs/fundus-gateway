import type { APPROVAL_DEFINITION_CHANGES } from "../constants/APPROVAL_DEFINITION_CHANGES.ts";
import type { IApprovalSnapshotTool } from "./IApprovalSnapshotTool.ts";
import type { IApprovalSnapshotDefinition } from "./IApprovalSnapshotDefinition.ts";

/**
 * A tool's request: the tool, whether it was added or
 * changed, the pinned definition it replaces and the new one, and the names
 * of the members that differ, so the approver sees the diff.
 */
export interface IToolApprovalSnapshot {
  /** The server that serves the tool. */
  readonly serverId: string;
  /** The tool. */
  readonly tool: IApprovalSnapshotTool;
  /** `added` for a tool its server did not list when it was approved, `changed` for a new definition. */
  readonly change: (typeof APPROVAL_DEFINITION_CHANGES)[number];
  /** The definition last approved, `null` for an added tool. */
  readonly previous: IApprovalSnapshotDefinition | null;
  /** The definition to approve. */
  readonly current: IApprovalSnapshotDefinition;
  /** Top-level members whose value differs between `previous` and `current`, by name. */
  readonly changedFields: readonly string[];
}
