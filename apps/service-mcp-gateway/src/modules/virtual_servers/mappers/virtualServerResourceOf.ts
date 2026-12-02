import type { VirtualServerResource } from "../interfaces/VirtualServerResource.ts";
import type { VirtualServerRow } from "../interfaces/VirtualServerRow.ts";
import type { VirtualServerToolRow } from "../interfaces/VirtualServerToolRow.ts";

/**
 * Turns a virtual server row and its selected tools into its
 * `virtual-servers` resource; a tool is `available` while it is one of
 * `availableToolIds`.
 */
export function virtualServerResourceOf(
  row: VirtualServerRow,
  tools: readonly VirtualServerToolRow[],
  availableToolIds: ReadonlySet<string>,
): VirtualServerResource {
  return {
    type: "virtual-servers",
    id: row.id,
    attributes: {
      name: row.name,
      slug: row.slug,
      description: row.description,
      tools: tools.map((tool) => ({
        toolId: tool.toolId,
        serverId: tool.serverId,
        name: tool.name,
        exposedName: tool.exposedName,
        available: availableToolIds.has(tool.toolId),
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
  };
}
