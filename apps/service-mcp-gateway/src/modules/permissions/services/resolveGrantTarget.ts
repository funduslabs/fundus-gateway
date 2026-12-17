import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findServer, findTool } from "../../servers/index.ts";
import type { GrantTarget } from "../interfaces/GrantTarget.ts";

/**
 * What a grant request names, from the tenant-filtered records: a server,
 * or a tool with its server; `undefined` when it is missing or of another
 * tenant. A removal committed meanwhile is caught by the grant's foreign
 * keys.
 */
export function resolveGrantTarget(
  context: RequestContext,
  input: { readonly serverId?: string | undefined; readonly toolId?: string | undefined },
): Promise<GrantTarget | undefined> {
  return withTenantTransactionThrowing(context, async (transaction) => {
    if (input.toolId !== undefined) {
      const tool = await findTool(transaction, input.toolId);
      return tool === undefined ? undefined : { serverId: tool.serverId, toolId: tool.id };
    }
    if (input.serverId === undefined) return undefined;
    const server = await findServer(transaction, { serverId: input.serverId });
    return server === undefined ? undefined : { serverId: server.id, toolId: null };
  });
}
