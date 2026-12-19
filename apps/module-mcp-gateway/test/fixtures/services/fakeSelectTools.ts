import type { IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeFailure } from "./fakeFailure.ts";

/**
 * The selection of `toolIds`, or the error answer when one cannot be selected.
 * @param state The fake gateway's state.
 * @param toolIds The tools to select, in order.
 * @param current The virtual server's selection so far, whose entries are kept.
 * @returns The selection, or the error answer.
 */
export function fakeSelectTools(
  state: IFakeGatewayState,
  toolIds: readonly string[],
  current: IVirtualServer["tools"],
): IVirtualServer["tools"] | Response {
  const selection: IVirtualServer["tools"][number][] = [];
  for (const [index, toolId] of toolIds.entries()) {
    const kept = current.find((entry) => entry.toolId === toolId);
    const tool = state.tools.get(toolId);
    const server = state.servers.get(tool?.serverId ?? "");
    if (kept === undefined && (tool === undefined || server?.status !== "approved"))
      return fakeFailure(422, "tool_not_selectable", `/data/attributes/tools/${index}/toolId`);
    const entry = kept ?? {
      toolId,
      serverId: tool!.serverId,
      name: tool!.name,
      exposedName: tool!.exposedName,
      isAvailable: true,
    };
    if (selection.some((other) => other.exposedName === entry.exposedName))
      return fakeFailure(409, "exposed_name_taken", `/data/attributes/tools/${index}/toolId`);
    selection.push(entry);
  }
  return selection;
}
