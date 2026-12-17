import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createCollectionDocument, type OperationResult, readListPage } from "@fundusstack/server";
import type { z } from "zod";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { toolResourceOf } from "../mappers/toolResourceOf.ts";
import { toolSortValueOf } from "../mappers/toolSortValueOf.ts";
import { findServer } from "../repositories/findServer.ts";
import { listToolRows } from "../repositories/listToolRows.ts";
import type { listServerToolsQuerySchema } from "../schemas/listServerToolsQuerySchema.ts";
import { canReadServers } from "./canReadServers.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * `listServerTools`: a page of the tools of one server as its last
 * discovery found them, by name. Like `getServer`: without a console
 * permission it is `403`; a server that is missing or of another tenant
 * is `404`.
 */
export async function listServerTools(
  context: RequestContext,
  input: { readonly serverId: string; readonly query: z.output<typeof listServerToolsQuerySchema> },
): Promise<OperationResult> {
  if (!(await canReadServers(context)))
    throw fundusErrorOf(
      permissionMissingError([
        permissions.manageServers,
        permissions.approveServers,
        permissions.useKillSwitch,
      ]),
    );
  const page = await withTenantTransactionThrowing(context, async (transaction) => {
    if ((await findServer(transaction, { serverId: input.serverId })) === undefined) return undefined;
    return orHttpError(
      await readListPage({
        query: input.query,
        sortable: ["name"],
        defaultSort: [{ field: "name", direction: "ascending" }],
        timestampFields: [],
        readRows: (request) => listToolRows(transaction, { ...request, serverId: input.serverId }),
        valueOf: toolSortValueOf,
      }),
    );
  });
  if (page === undefined) throw fundusErrorOf(notFoundError("The server"));
  return {
    status: 200,
    document: createCollectionDocument({
      resources: page.rows.map(toolResourceOf),
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
  };
}
