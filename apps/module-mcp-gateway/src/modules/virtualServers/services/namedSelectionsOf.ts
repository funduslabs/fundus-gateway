import type { IServer, IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import type { NamedSelection } from "../interfaces/NamedSelection.ts";
import type { PickedTool } from "../interfaces/PickedTool.ts";

/** Everything `namedSelectionsOf` looks at. */
interface INamedSelectionsArgs {
  /** The selected tools, in the order they were picked. */
  readonly toolIds: readonly string[];
  /** The selectable tools by id. */
  readonly selectableTools: ReadonlyMap<string, PickedTool>;
  /** The tools picked in the form, as they were when picked. */
  readonly picked: ReadonlyMap<string, PickedTool>;
  /** The virtual server the form changes, if any. */
  readonly initial: IVirtualServer | undefined;
  /** The tenant's servers. */
  readonly servers: readonly IServer[] | undefined;
}

/**
 * The selected tools with the names clients see and their servers' names.
 * @param args The selection, the selectable and picked tools, the virtual server and the servers.
 * @returns The selected tools as the names preview shows them.
 */
export function namedSelectionsOf(args: INamedSelectionsArgs): NamedSelection[] {
  const { toolIds, selectableTools, picked, initial, servers } = args;
  return toolIds.flatMap((toolId): NamedSelection[] => {
    const tool = selectableTools.get(toolId) ?? picked.get(toolId);
    if (tool !== undefined) return [tool];
    const kept = initial?.tools.find((entry) => entry.toolId === toolId);
    if (kept === undefined) return [];
    const server = servers?.find((candidate) => candidate.id === kept.serverId);
    return [{ toolId, exposedName: kept.exposedName, serverName: server?.name ?? "" }];
  });
}
