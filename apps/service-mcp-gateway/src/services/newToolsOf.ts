import type { IUpstreamTool } from "@fundusstack/mcp-gateway-upstream";
import type { INewTool } from "../interfaces/INewTool.ts";
import { definitionHashOf } from "./definitionHashOf.ts";
import { exposedNameOf } from "./exposedNameOf.ts";
import { plainExposedNameOf } from "./plainExposedNameOf.ts";
import { createUuidV7 } from "./createUuidV7.ts";

/**
 * The records of newly discovered tools of a server: a fresh id each and an
 * exposed name that none of `taken` and none of the others has. Every tool
 * whose plain name `<prefix>__<name>` fits and is free gets it first; the
 * others then get derived names in the order of their upstream names, so
 * the mapping does not depend on the order of the list. `taken` gains the
 * new names. Each is `pending_approval` with the hash of its definition.
 *
 * @param server - The server's ID and tool prefix.
 * @param tools - The newly discovered tools as the server listed them.
 * @param taken - The exposed names already in use within the server; it gains the new ones.
 * @returns One record per tool, in the order of the list.
 */
export function newToolsOf(
  server: { readonly id: string; readonly prefix: string },
  tools: readonly IUpstreamTool[],
  taken: Set<string>,
): INewTool[] {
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
  return tools.map((tool) => {
    // Both loops above name every tool of the list.
    const exposedName = names.get(tool.name);
    if (exposedName === undefined) throw new Error(`The tool ${tool.name} got no exposed name.`);
    return {
      id: createUuidV7(),
      serverId: server.id,
      name: tool.name,
      exposedName,
      definition: tool,
      definitionHash: definitionHashOf(tool),
      status: "pending_approval",
    };
  });
}
