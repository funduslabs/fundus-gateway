import type { ToolApprovalSnapshot } from "../../../interfaces/ToolApprovalSnapshot.ts";
import type { NewTool } from "../../../interfaces/NewTool.ts";
import type { ToolRow } from "../../../interfaces/ToolRow.ts";
import { changedFieldsOf } from "./changedFieldsOf.ts";

/**
 * What a tool's approval request approves: its listed
 * definition and, when one was approved before, the pinned definition it
 * replaces, with the names of the members that differ.
 */
export function toolApprovalSnapshotOf(
  tool: NewTool | ToolRow,
  pinned: { readonly definition: Readonly<Record<string, unknown>>; readonly definitionHash: string } | null,
): ToolApprovalSnapshot {
  return {
    serverId: tool.serverId,
    tool: { id: tool.id, name: tool.name, exposedName: tool.exposedName },
    change: pinned === null ? "added" : "changed",
    previous:
      pinned === null
        ? null
        : { definition: { ...pinned.definition }, definitionHash: pinned.definitionHash },
    current: { definition: { ...tool.definition }, definitionHash: tool.definitionHash },
    changedFields: changedFieldsOf(pinned?.definition ?? {}, tool.definition),
  };
}
