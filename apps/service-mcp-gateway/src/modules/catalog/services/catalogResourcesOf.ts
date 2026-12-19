import { type IResult, ok } from "@fundusstack/core";
import { slug } from "@fundusstack/mcp-gateway-contracts";
import type { RequestError } from "@fundusstack/server";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findConnectedServerIds } from "../../connections/repositories/findConnectedServerIds.ts";
import type { VirtualServerRow } from "../../virtualServers/interfaces/VirtualServerRow.ts";
import type { CatalogToolRow } from "../interfaces/CatalogToolRow.ts";
import type { CatalogVirtualServerResource } from "../interfaces/CatalogVirtualServerResource.ts";
import { catalogVirtualServerResourceOf } from "../mappers/catalogVirtualServerResourceOf.ts";
import { toolAccessOf } from "./toolAccessOf.ts";

/**
 * The path of the MCP endpoint at the tenant origin. The request reaches the
 * service at its internal address through the platform proxy, so the origin
 * clients use is not known here; clients resolve the path against the
 * tenant URL they called.
 */
const mcpBasePath = `/api/${slug}/v1/mcp`;

/**
 * The catalog resources of virtual servers with the tools each shows,
 * asked of SpiceDB for the caller after the transaction ended, and whether
 * the caller is connected to the servers that need a personal connection. A
 * tool SpiceDB holds unavailable is not shown (`toolAccessOf`); with
 * `usable`, only the tools whose usability is that remain, and a virtual
 * server left without tools is not shown.
 */
export async function catalogResourcesOf(
  context: RequestContext,
  entries: readonly { readonly row: VirtualServerRow; readonly tools: readonly CatalogToolRow[] }[],
  usable?: boolean,
): Promise<IResult<CatalogVirtualServerResource[], RequestError>> {
  const checked = await toolAccessOf(
    context,
    entries.flatMap((entry) => entry.tools),
  );
  if (!checked.isOk) return checked;
  const access = checked.value;
  const personal = new Set(
    entries.flatMap((entry) =>
      entry.tools.filter((tool) => tool.credentialMode === "oauth_per_person").map((tool) => tool.serverId),
    ),
  );
  const connected =
    personal.size === 0
      ? ok(new Set<string>())
      : await withTenantTransaction(context, async (transaction) =>
          ok(
            await findConnectedServerIds(transaction, {
              principalId: context.caller.principal.id,
              serverIds: [...personal],
            }),
          ),
        );
  if (!connected.isOk) return connected;
  const connectedServerIds = connected.value;
  const resources = entries.flatMap(({ row, tools }) => {
    // A tool without access is one SpiceDB holds unavailable: it is not shown.
    const shown = tools.filter((tool) => {
      const toolAccess = access.get(tool.toolId);
      return toolAccess !== undefined && (usable === undefined || toolAccess.usable === usable);
    });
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
  return ok(resources);
}
