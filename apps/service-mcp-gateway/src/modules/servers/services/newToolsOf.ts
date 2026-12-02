import { createId } from "@funduslabs/core";
import { idPrefixes } from "@funduslabs/mcp-gateway-contracts";
import type { UpstreamTool } from "@funduslabs/mcp-gateway-upstream";
import type { NewTool } from "../interfaces/NewTool.ts";
import { definitionHashOf } from "./definitionHashOf.ts";
import { exposedNameOf, plainExposedNameOf } from "./exposedNameOf.ts";

/**
 * The records of newly discovered tools of a server: a fresh id each and an
 * exposed name that none of `taken` and none of the others has. Every tool
 * whose plain name `<prefix>__<name>` fits and is free gets it first; the
 * others then get derived names in the order of their upstream names, so
 * the mapping does not depend on the order of the list. `taken` gains the
 * new names. Each is `pending_approval` with the hash of its definition.
 */
export function newToolsOf(
  server: { readonly id: string; readonly prefix: string },
  tools: readonly UpstreamTool[],
  taken: Set<string>,
): NewTool[] {
  const names = new Map<string, string>();
  for (const tool of tools) {
    const plain = plainExposedNameOf(server.prefix, tool.name);
    if (plain !== undefined && !taken.has(plain)) {
      names.set(tool.name, plain);
      taken.add(plain);
    }
  }
  const derived = tools
    .map((tool) => tool.name)
    .filter((name) => !names.has(name))
    .toSorted((left, right) => (left < right ? -1 : left > right ? 1 : 0));
  for (const name of derived) {
    const exposedName = exposedNameOf(server.prefix, name, taken);
    names.set(name, exposedName);
    taken.add(exposedName);
  }
  return tools.map((tool) => ({
    id: createId(idPrefixes.tool),
    serverId: server.id,
    name: tool.name,
    exposedName: names.get(tool.name) as string,
    definition: tool,
    definitionHash: definitionHashOf(tool),
    status: "pending_approval",
  }));
}
