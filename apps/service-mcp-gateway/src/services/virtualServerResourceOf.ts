import type { IVirtualServerResource } from "../interfaces/IVirtualServerResource.ts";
import type { IVirtualServerRow } from "../interfaces/IVirtualServerRow.ts";
import type { IVirtualServerToolRow } from "../interfaces/IVirtualServerToolRow.ts";

/**
 * Turns a virtual server row and its selected tools into its
 * `virtual-servers` resource; a tool is `isAvailable` while it is one of
 * `availableToolIds`.
 *
 * @param row - The stored virtual server.
 * @param tools - The tools the virtual server selected.
 * @param availableToolIds - The IDs of the tools that are available now.
 * @returns The resource with ISO timestamps.
 */
export function virtualServerResourceOf(
  row: IVirtualServerRow,
  tools: readonly IVirtualServerToolRow[],
  availableToolIds: ReadonlySet<string>,
): IVirtualServerResource {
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
        isAvailable: availableToolIds.has(tool.toolId),
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
  };
}
