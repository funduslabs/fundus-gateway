import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import { findSelectedTool } from "../repositories/findSelectedTool.ts";

/** The tool selected under an exposed name with the tool and its server, read in a transaction of its own. */
export function selectedToolOf(
  context: McpRequestContext,
  exposedName: string,
): Promise<IResult<Awaited<ReturnType<typeof findSelectedTool>>, RequestError>> {
  return withTenantTransaction(context, async (transaction) =>
    ok(await findSelectedTool(transaction, { virtualServerId: context.virtualServer.id, exposedName })),
  );
}
