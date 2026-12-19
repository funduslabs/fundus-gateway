import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findServer } from "../../servers/repositories/findServer.ts";
import { findTool } from "../../servers/repositories/findTool.ts";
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
): Promise<IResult<GrantTarget | undefined, RequestError>> {
  return withTenantTransaction(
    context,
    async (transaction): Promise<IResult<GrantTarget | undefined, never>> => {
      if (input.toolId !== undefined) {
        const tool = await findTool(transaction, input.toolId);
        return ok(tool === undefined ? undefined : { serverId: tool.serverId, toolId: tool.id });
      }
      if (input.serverId === undefined) return ok(undefined);
      const server = await findServer(transaction, { serverId: input.serverId });
      return ok(server === undefined ? undefined : { serverId: server.id, toolId: null });
    },
  );
}
