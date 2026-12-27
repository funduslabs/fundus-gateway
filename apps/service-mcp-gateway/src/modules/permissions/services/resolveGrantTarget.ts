import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { findTool } from "../../../repositories/findTool.ts";
import type { IGrantTarget } from "../interfaces/IGrantTarget.ts";

/**
 * What a grant request names, from the tenant-filtered records: a server,
 * or a tool with its server; `undefined` when it is missing or of another
 * tenant. A removal committed meanwhile is caught by the grant's foreign
 * keys.
 *
 * @param context - The request's context.
 * @param input - The IDs of the server and of the tool, which takes precedence when both are given.
 * @returns The server's ID with the tool's ID or null, undefined if missing, or the transaction's error.
 */
export function resolveGrantTarget(
  context: IRequestContext,
  input: { readonly serverId?: string | undefined; readonly toolId?: string | undefined },
): Promise<IResult<IGrantTarget | undefined, IRequestError>> {
  return withTenantTransaction(
    context,
    async (transaction): Promise<IResult<IGrantTarget | undefined, never>> => {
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
