import { slug } from "@funduslabs/mcp-gateway-contracts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import type { VirtualServerRow } from "../../virtual_servers/index.ts";
import type { CatalogToolRow } from "../interfaces/CatalogToolRow.ts";
import type { CatalogVirtualServerResource } from "../interfaces/CatalogVirtualServerResource.ts";
import { catalogVirtualServerResourceOf } from "../mappers/catalogVirtualServerResourceOf.ts";
import { toolAccessOf } from "./toolAccessOf.ts";

/**
 * The catalog resources of virtual servers with the tools each shows,
 * asked of SpiceDB for the caller after the transaction ended. With
 * `usable`, only the tools whose usability is that remain, and a virtual
 * server left without tools is not shown.
 */
export async function catalogResourcesOf(
  context: RequestContext,
  entries: readonly { readonly row: VirtualServerRow; readonly tools: readonly CatalogToolRow[] }[],
  usable?: boolean,
): Promise<CatalogVirtualServerResource[]> {
  const access = await toolAccessOf(
    context,
    entries.flatMap((entry) => entry.tools),
  );
  const mcpBaseUrl = `${publicUrlOf(context.url).origin}/api/${slug}/mcp`;
  return entries.flatMap(({ row, tools }) => {
    const shown =
      usable === undefined ? tools : tools.filter((tool) => access.get(tool.toolId)?.usable === usable);
    if (shown.length === 0) return [];
    return [
      catalogVirtualServerResourceOf({ row, tools: shown, access, templates: context.templates, mcpBaseUrl }),
    ];
  });
}
