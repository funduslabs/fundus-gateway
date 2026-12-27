import type { IUpstreamTool } from "../../../interfaces/IUpstreamTool.ts";
import type { IToolRow } from "../../../interfaces/IToolRow.ts";
import type { IToolSnapshotChanges } from "../interfaces/IToolSnapshotChanges.ts";
import { definitionHashOf } from "../../../services/definitionHashOf.ts";
import { newToolsOf } from "../../../services/newToolsOf.ts";

/**
 * How the stored tools of a server follow a new discovery, matched by
 * upstream name: a tool listed again keeps its id and stored exposed name
 * and takes the new definition with its hash, a new one is
 * added, one no longer listed is removed.
 *
 * @param server - The server's ID and tool prefix, used for the exposed names of new tools.
 * @param stored - The server's stored tools.
 * @param discovered - The tools the server lists now.
 * @returns The tools to add, the kept ones with their new definition and hash, and the stored ones to remove.
 */
export function toolSnapshotChangesOf(
  server: { readonly id: string; readonly prefix: string },
  stored: readonly IToolRow[],
  discovered: readonly IUpstreamTool[],
): IToolSnapshotChanges {
  const byName = new Map(stored.map((tool) => [tool.name, tool]));
  const listed = new Set(discovered.map((tool) => tool.name));
  const kept = discovered.flatMap((tool) => {
    const row = byName.get(tool.name);
    return row === undefined ? [] : [{ id: row.id, exposedName: row.exposedName, definition: tool }];
  });
  const taken = new Set(kept.map((tool) => tool.exposedName));
  return {
    added: newToolsOf(
      server,
      discovered.filter((tool) => !byName.has(tool.name)),
      taken,
    ),
    kept: kept.map(({ id, definition }) => ({
      id,
      definition,
      definitionHash: definitionHashOf(definition),
    })),
    removed: stored.filter((tool) => !listed.has(tool.name)),
  };
}
