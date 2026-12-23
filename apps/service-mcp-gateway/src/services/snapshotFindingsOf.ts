import type { IApprovalSnapshot } from "../interfaces/IApprovalSnapshot.ts";
import type { IDefinitionFinding } from "../interfaces/IDefinitionFinding.ts";
import { definitionFindingsOf } from "./definitionFindingsOf.ts";

/**
 * The suspicious passages of every tool definition an approval request asks to approve.
 *
 * @param snapshot - What the request approves.
 * @returns The findings; none for a re-identification, which approves no definition.
 */
export function snapshotFindingsOf(snapshot: IApprovalSnapshot): IDefinitionFinding[] {
  if ("auditRecordIds" in snapshot) return [];
  if ("current" in snapshot) {
    return definitionFindingsOf({ id: snapshot.tool.id, definition: snapshot.current.definition });
  }
  return snapshot.tools.flatMap(({ id, definition }) =>
    definition === null ? [] : definitionFindingsOf({ id, definition }),
  );
}
