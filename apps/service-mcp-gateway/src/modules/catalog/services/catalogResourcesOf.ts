import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { findConnectedServerIds } from "../../../repositories/findConnectedServerIds.ts";
import type { IVirtualServerRow } from "../../../interfaces/IVirtualServerRow.ts";
import type { ICatalogToolRow } from "../interfaces/ICatalogToolRow.ts";
import type { ICatalogVirtualServerResource } from "../interfaces/ICatalogVirtualServerResource.ts";
import { catalogVirtualServerResourceOf } from "./catalogVirtualServerResourceOf.ts";
import { toolAccessOf } from "./toolAccessOf.ts";

/**
 * The path of the MCP endpoint at the tenant origin. The request reaches the
 * service at its internal address through the platform proxy, so the origin
 * clients use is not known here; clients resolve the path against the
 * tenant URL they called.
 */
const mcpBasePath = `/api/${SLUG}/v1/mcp`;

/**
 * The servers needing a personal connection, of the entries' tools, that the caller is connected to.
 *
 * @param context - The request's context with the caller.
 * @param entries - Each virtual server's row with its catalog tools.
 * @returns The IDs of the connected servers; none read without such a server.
 */
async function connectedServerIdsOf(
  context: IRequestContext,
  entries: readonly { readonly tools: readonly ICatalogToolRow[] }[],
): Promise<IResult<ReadonlySet<string>, IRequestError>> {
  const personal = new Set(
    entries.flatMap((entry) =>
      entry.tools.filter((tool) => tool.credentialMode === "oauth_per_person").map((tool) => tool.serverId),
    ),
  );
  if (personal.size === 0) return ok(new Set<string>());
  return withTenantTransaction(context, async (transaction) =>
    ok(
      await findConnectedServerIds(transaction, {
        principalId: context.caller.principal.id,
        serverIds: [...personal],
      }),
    ),
  );
}

/**
 * The catalog resources of virtual servers with the tools each shows,
 * asked of SpiceDB for the caller after the transaction ended, and whether
 * the caller is connected to the servers that need a personal connection. A
 * tool SpiceDB holds unavailable is not shown (`toolAccessOf`); with
 * `isUsable`, only the tools whose usability is that remain, and a virtual
 * server left without tools is not shown.
 *
 * @param context - The request's context with the caller, tenant and templates.
 * @param entries - Each virtual server's row with its catalog tools.
 * @param isUsable - The usability a tool must have to be shown; undefined shows usable and unusable tools.
 * @returns The catalog resources of the virtual servers that keep a tool, or an error of SpiceDB or the database.
 */
export async function catalogResourcesOf(
  context: IRequestContext,
  entries: readonly { readonly row: IVirtualServerRow; readonly tools: readonly ICatalogToolRow[] }[],
  isUsable?: boolean,
): Promise<IResult<ICatalogVirtualServerResource[], IRequestError>> {
  const checked = await toolAccessOf(
    context,
    entries.flatMap((entry) => entry.tools),
  );
  if (!checked.isOk) return checked;
  const access = checked.value;
  const connected = await connectedServerIdsOf(context, entries);
  if (!connected.isOk) return connected;
  const connectedServerIds = connected.value;
  const resources = entries.flatMap(({ row, tools }) => {
    // A tool without access is one SpiceDB holds unavailable: it is not shown.
    const shown = tools.filter((tool) => {
      const toolAccess = access.get(tool.toolId);
      return toolAccess !== undefined && (isUsable === undefined || toolAccess.isUsable === isUsable);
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
