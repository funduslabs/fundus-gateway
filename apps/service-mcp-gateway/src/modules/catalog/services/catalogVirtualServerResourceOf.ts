import type { ITemplateCatalog } from "../../../interfaces/ITemplateCatalog.ts";
import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";
import type { ICatalogToolRow } from "../interfaces/ICatalogToolRow.ts";
import type { ICatalogVirtualServerResource } from "../interfaces/ICatalogVirtualServerResource.ts";
import type { IToolAccess } from "../interfaces/IToolAccess.ts";
import { catalogDescriptionOf } from "./catalogDescriptionOf.ts";

/** A non-blank title of a tool definition, its own or that of its annotations. */
function titleOf(definition: Record<string, unknown>): string | null {
  const annotations = definition["annotations"];
  const candidates = [
    definition["title"],
    typeof annotations === "object" && annotations !== null && "title" in annotations
      ? annotations.title
      : undefined,
  ];
  const title = candidates.find((value) => typeof value === "string" && value.trim() !== "");
  return typeof title === "string" ? title.trim() : null;
}

/**
 * Turns a virtual server and its catalog tools into its
 * `catalog-virtual-servers` resource, each tool with its description,
 * whether the caller can use it and whether it needs a personal connection
 * and the caller has one. A tool without an entry in `access`
 * is not usable.
 *
 * @param input - The virtual server's row, its tools, their access by tool ID, the IDs of the servers the caller is
 *   connected to, the templates and the MCP endpoint's base path.
 * @returns The resource, with the MCP path of the virtual server's slug.
 */
export function catalogVirtualServerResourceOf(input: {
  readonly row: IVirtualServerRow;
  readonly tools: readonly ICatalogToolRow[];
  readonly access: ReadonlyMap<string, IToolAccess>;
  readonly connectedServerIds: ReadonlySet<string>;
  readonly templates: ITemplateCatalog;
  readonly mcpBasePath: string;
}): ICatalogVirtualServerResource {
  const { row } = input;
  return {
    type: "catalog-virtual-servers",
    id: row.id,
    attributes: {
      name: row.name,
      slug: row.slug,
      description: row.description,
      mcpPath: `${input.mcpBasePath}/${row.slug}`,
      tools: input.tools.map((tool) => {
        const access = input.access.get(tool.toolId) ?? { isUsable: false, reason: "unavailable" as const };
        return {
          toolId: tool.toolId,
          exposedName: tool.exposedName,
          name: tool.name,
          title: titleOf(tool.definition),
          ...catalogDescriptionOf(tool, input.templates),
          serverId: tool.serverId,
          serverName: tool.serverName,
          isUsable: access.isUsable,
          reason: access.reason,
          connection:
            tool.credentialMode !== "oauth_per_person"
              ? "not_required"
              : input.connectedServerIds.has(tool.serverId)
                ? "connected"
                : "missing",
        };
      }),
    },
  };
}
