import type { INamedSelection } from "../interfaces/INamedSelection.ts";
import type { INamedSelectionsOfArgs } from "../interfaces/INamedSelectionsOfArgs.ts";

/**
 * The selected tools with the names clients see and their servers' names.
 * @param args The selection, the selectable and picked tools, the virtual server and the servers.
 * @returns The selected tools as the names preview shows them.
 */
export function namedSelectionsOf(args: INamedSelectionsOfArgs): INamedSelection[] {
  const { toolIds, selectableTools, picked, initial, servers } = args;
  return toolIds.flatMap((toolId): INamedSelection[] => {
    const tool = selectableTools.get(toolId) ?? picked.get(toolId);
    if (tool !== undefined) return [tool];
    const kept = initial?.tools.find((entry) => entry.toolId === toolId);
    if (kept === undefined) return [];
    const server = servers?.find((candidate) => candidate.id === kept.serverId);
    return [{ toolId, exposedName: kept.exposedName, serverName: server?.name ?? "" }];
  });
}
