import type { IToolApprovalSnapshot } from "../../../interfaces/IToolApprovalSnapshot.ts";
import type { INewTool } from "../../../interfaces/INewTool.ts";
import type { IToolRow } from "../../../interfaces/IToolRow.ts";
import { changedFieldsOf } from "./changedFieldsOf.ts";

/**
 * What a tool's approval request approves: its listed
 * definition and, when one was approved before, the pinned definition it
 * replaces, with the names of the members that differ.
 *
 * @param tool - The tool, new or stored, with its listed definition and its hash.
 * @param pinned - The definition approved before and its hash, or `null` for a tool never approved.
 * @returns The snapshot, `added` without a pinned definition and `changed` with one.
 */
export function toolApprovalSnapshotOf(
  tool: INewTool | IToolRow,
  pinned: { readonly definition: Readonly<Record<string, unknown>>; readonly definitionHash: string } | null,
): IToolApprovalSnapshot {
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
