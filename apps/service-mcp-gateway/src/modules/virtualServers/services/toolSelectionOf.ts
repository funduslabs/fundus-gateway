import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { findToolReferences } from "../../../repositories/findToolReferences.ts";
import { exposedNameTaken } from "../errors/exposedNameTaken.ts";
import type { ISelectedTool } from "../interfaces/ISelectedTool.ts";
import type { IVirtualServerToolRow } from "../../../interfaces/IVirtualServerToolRow.ts";
import { toolNotSelectable } from "../errors/toolNotSelectable.ts";

/**
 * How the selected tools of a virtual server follow a requested list. A
 * tool selected already stays as stored, available or not; a new one must
 * be a tool of the tenant whose server is `approved` (`422`
 * `tool_not_selectable`), and its exposed name must not be selected under
 * another tool (`409` `exposed_name_taken`).
 *
 * @param transaction - The tenant transaction, which locks the new tools' servers until it ends.
 * @param input - The tools the virtual server selects now and the tool IDs requested, in the request's order.
 * @returns The tools to add and the tool IDs to take out, or the `409` or `422` error of the first refused tool.
 */
export async function toolSelectionOf(
  transaction: ITenantTransaction,
  input: {
    readonly stored: readonly IVirtualServerToolRow[];
    readonly requested: readonly { readonly toolId: string }[];
  },
): Promise<
  IResult<
    { readonly added: readonly ISelectedTool[]; readonly removedToolIds: readonly string[] },
    RequestError
  >
> {
  const storedIds = new Set(input.stored.map((tool) => tool.toolId));
  const requestedIds = new Set(input.requested.map((tool) => tool.toolId));
  const references = new Map(
    (
      await findToolReferences(transaction, {
        toolIds: [...requestedIds].filter((toolId) => !storedIds.has(toolId)),
        // The servers stay approved until the selection is committed.
        shouldLock: true,
      })
    ).map((reference) => [reference.toolId, reference]),
  );
  const exposedNames = new Set(
    input.stored.filter((tool) => requestedIds.has(tool.toolId)).map((tool) => tool.exposedName),
  );
  const added: ISelectedTool[] = [];
  for (const [index, { toolId }] of input.requested.entries()) {
    if (storedIds.has(toolId)) continue;
    const reference = references.get(toolId);
    if (reference === undefined || reference.serverStatus !== "approved")
      return err(toolNotSelectable(index));
    if (exposedNames.has(reference.exposedName)) return err(exposedNameTaken(index));
    exposedNames.add(reference.exposedName);
    added.push({
      toolId,
      serverId: reference.serverId,
      name: reference.name,
      exposedName: reference.exposedName,
    });
  }
  return ok({
    added,
    removedToolIds: input.stored.filter((tool) => !requestedIds.has(tool.toolId)).map((tool) => tool.toolId),
  });
}
