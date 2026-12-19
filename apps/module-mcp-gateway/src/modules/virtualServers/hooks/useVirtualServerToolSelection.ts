import type { IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import { useState } from "react";
import { useAllServers } from "../../../hooks/useAllServers.ts";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useSelectableTools } from "../../../hooks/useSelectableTools.ts";
import type { IVirtualServerToolSelection } from "../interfaces/IVirtualServerToolSelection.ts";
import type { IPickedTool } from "../interfaces/IPickedTool.ts";
import { collidingNames } from "../services/collidingNames.ts";
import { namedSelectionsOf } from "../services/namedSelectionsOf.ts";
import { pickableToolsOf } from "../services/pickableToolsOf.ts";
import { unavailableSelectionsOf } from "../services/unavailableSelectionsOf.ts";

/**
 * The tools the virtual server form selects, from the tools of approved
 * servers, with those that can no longer be selected and the names clients
 * will see.
 * @param initial The virtual server to change; without it the form creates one.
 * @returns The selection and how to change it.
 */
export function useVirtualServerToolSelection(
  initial: IVirtualServer | undefined,
): IVirtualServerToolSelection {
  const i18n = useI18n();
  const servers = useAllServers();
  const selectable = useSelectableTools(servers.data ?? []);
  const [toolIds, setToolIds] = useState<readonly string[]>(initial?.tools.map((tool) => tool.toolId) ?? []);
  // Tools picked in this form, as they were when picked: a refetch may drop them from the picker.
  const [picked, setPicked] = useState<ReadonlyMap<string, IPickedTool>>(new Map());
  const selectableTools = pickableToolsOf(selectable.servers);
  const isLoading = servers.isPending || selectable.isPending;
  const isError = servers.isError || selectable.isError;
  // Picked here, but no longer selectable: the service would refuse them (`tool_not_selectable`).
  const gone = isLoading || isError ? [] : goneToolsOf(toolIds, picked, selectableTools);
  const allServers = servers.data ?? [];
  const named = namedSelectionsOf({ toolIds, selectableTools, picked, initial, servers: servers.data });
  return {
    toolIds,
    servers: selectable.servers,
    isLoading,
    isError,
    gone,
    unavailable: unavailableSelectionsOf({ initial, selectableTools, gone, servers: allServers, i18n }),
    named,
    colliding: collidingNames(named),
    toggle: (toolId, isSelected) => {
      const tool = selectableTools.get(toolId);
      if (isSelected && tool !== undefined) setPicked((current) => new Map(current).set(toolId, tool));
      setToolIds((current) => toggled(current, toolId, isSelected));
    },
  };
}

/** The tools picked here that are no longer selectable. */
function goneToolsOf(
  toolIds: readonly string[],
  picked: ReadonlyMap<string, IPickedTool>,
  selectableTools: ReadonlyMap<string, IPickedTool>,
): IPickedTool[] {
  return toolIds.flatMap((toolId) => {
    const tool = picked.get(toolId);
    return tool === undefined || selectableTools.has(toolId) ? [] : [tool];
  });
}

/** The selection with `toolId` added at the end or removed. */
function toggled(current: readonly string[], toolId: string, isSelected: boolean): readonly string[] {
  if (!isSelected) return current.filter((id) => id !== toolId);
  return current.includes(toolId) ? current : [...current, toolId];
}
