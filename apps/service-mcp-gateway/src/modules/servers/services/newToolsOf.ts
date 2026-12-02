import { createId } from "@funduslabs/core";
import { idPrefixes } from "@funduslabs/mcp-gateway-contracts";
import type { UpstreamTool } from "@funduslabs/mcp-gateway-upstream";
import type { NewTool } from "../interfaces/NewTool.ts";
import { exposedNameOf } from "./exposedNameOf.ts";

/**
 * The records of newly discovered tools of a server: a fresh id each and an
 * exposed name that none of `taken` and none of the others has. `taken`
 * gains the new names.
 */
export function newToolsOf(
  server: { readonly id: string; readonly prefix: string },
  tools: readonly UpstreamTool[],
  taken: Set<string>,
): NewTool[] {
  return tools.map((tool) => {
    const exposedName = exposedNameOf(server.prefix, tool.name, taken);
    taken.add(exposedName);
    return {
      id: createId(idPrefixes.tool),
      serverId: server.id,
      name: tool.name,
      exposedName,
      definition: tool,
    };
  });
}
