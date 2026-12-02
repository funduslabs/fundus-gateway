import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { findToolReferences } from "../../servers/index.ts";
import { exposedNameTaken } from "../exposedNameTaken.ts";
import type { SelectedTool } from "../interfaces/SelectedTool.ts";
import type { VirtualServerToolRow } from "../interfaces/VirtualServerToolRow.ts";
import { toolNotSelectable } from "../toolNotSelectable.ts";

/**
 * How the selected tools of a virtual server follow a requested list. A
 * tool selected already stays as stored, available or not; a new one must
 * be a tool of the tenant whose server is `approved` (`422`
 * `tool_not_selectable`), and its exposed name must not be selected under
 * another tool (`409` `exposed_name_taken`).
 */
export async function toolSelectionOf(
  transaction: TenantTransaction,
  input: {
    readonly stored: readonly VirtualServerToolRow[];
    readonly requested: readonly { readonly toolId: string }[];
  },
): Promise<{ readonly added: readonly SelectedTool[]; readonly removedToolIds: readonly string[] }> {
  const storedIds = new Set(input.stored.map((tool) => tool.toolId));
  const requestedIds = new Set(input.requested.map((tool) => tool.toolId));
  const references = new Map(
    (
      await findToolReferences(transaction, {
        toolIds: [...requestedIds].filter((toolId) => !storedIds.has(toolId)),
        // The servers stay approved until the selection is committed.
        lock: true,
      })
    ).map((reference) => [reference.toolId, reference]),
  );
  const exposedNames = new Set(
    input.stored.filter((tool) => requestedIds.has(tool.toolId)).map((tool) => tool.exposedName),
  );
  const added: SelectedTool[] = [];
  for (const [index, { toolId }] of input.requested.entries()) {
    if (storedIds.has(toolId)) continue;
    const reference = references.get(toolId);
    if (reference === undefined || reference.serverStatus !== "approved") throw toolNotSelectable(index);
    if (exposedNames.has(reference.exposedName)) throw exposedNameTaken(index);
    exposedNames.add(reference.exposedName);
    added.push({
      toolId,
      serverId: reference.serverId,
      name: reference.name,
      exposedName: reference.exposedName,
    });
  }
  return {
    added,
    removedToolIds: input.stored.filter((tool) => !requestedIds.has(tool.toolId)).map((tool) => tool.toolId),
  };
}
