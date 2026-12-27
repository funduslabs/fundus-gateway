import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import { findSelectedTool } from "../repositories/findSelectedTool.ts";

/**
 * The tool selected under an exposed name with the tool and its server, read in a transaction of its own.
 *
 * @param context - The MCP request's context with the virtual server.
 * @param exposedName - The name the client called the tool by.
 * @returns The selection and stored tool as `findSelectedTool` reads them, or an error of the transaction.
 */
export function selectedToolOf(
  context: IMcpRequestContext,
  exposedName: string,
): Promise<IResult<Awaited<ReturnType<typeof findSelectedTool>>, IRequestError>> {
  return withTenantTransaction(context, async (transaction) =>
    ok(await findSelectedTool(transaction, { virtualServerId: context.virtualServer.id, exposedName })),
  );
}
