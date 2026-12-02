import { slug } from "@funduslabs/mcp-gateway-contracts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findConnectedServerIds } from "../../connections/index.ts";
import type { VirtualServerRow } from "../../virtual_servers/index.ts";
import type { CatalogToolRow } from "../interfaces/CatalogToolRow.ts";
import type { CatalogVirtualServerResource } from "../interfaces/CatalogVirtualServerResource.ts";
import { catalogVirtualServerResourceOf } from "../mappers/catalogVirtualServerResourceOf.ts";
import { toolAccessOf } from "./toolAccessOf.ts";

/**
 * The path of the MCP endpoint at the tenant origin. The request reaches the
 * service at its internal address through the platform proxy, so the origin
 * clients use is not known here; clients resolve the path against the
 * tenant URL they called (ADR 0014 §1).
 */
const mcpBasePath = `/api/${slug}/mcp`;

/**
 * The catalog resources of virtual servers with the tools each shows,
 * asked of SpiceDB for the caller after the transaction ended, and whether
 * the caller is connected to the servers that need a personal connection. With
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
  const personal = new Set(
    entries.flatMap((entry) =>
      entry.tools.filter((tool) => tool.credentialMode === "oauth_per_person").map((tool) => tool.serverId),
    ),
  );
  const connectedServerIds =
    personal.size === 0
      ? new Set<string>()
      : await withTenantTransaction(context, (transaction) =>
          findConnectedServerIds(transaction, {
            principalId: context.caller.principal.id,
            serverIds: [...personal],
          }),
        );
  return entries.flatMap(({ row, tools }) => {
    const shown =
      usable === undefined ? tools : tools.filter((tool) => access.get(tool.toolId)?.usable === usable);
    if (shown.length === 0) return [];
    return [
      catalogVirtualServerResourceOf({
        row,
        tools: shown,
        access,
        connectedServerIds,
        templates: context.templates,
        mcpBasePath,
      }),
    ];
  });
}
