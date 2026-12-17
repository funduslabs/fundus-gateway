import { permissions } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type OperationResult,
  parseFilters,
  readListPage,
} from "@fundusstack/server";
import type { z } from "zod";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { connectionResourceOf } from "../mappers/connectionResourceOf.ts";
import { connectionSortValueOf } from "../mappers/connectionSortValueOf.ts";
import { listConnectionRows } from "../repositories/listConnectionRows.ts";
import type { listConnectionsQuerySchema } from "../schemas/listConnectionsQuerySchema.ts";
import { orHttpError } from "../../../http/orHttpError.ts";

/**
 * `listConnections`: a page of the caller's own connections to target
 * systems ("My connections", FUN-109), by default the newest first. Each
 * names its server, whether a call would use it now (`active`) or the
 * person has to connect again (`broken`: the server's URL or target
 * changed, or its token expired and cannot be renewed), when the person
 * connected and when the gateway last sent its token. Never a token. A
 * revoked connection is gone, so it is not listed. Nobody lists another
 * person's connections; a service account has none. Needs
 * `mcp-gateway.use` (`403`).
 */
export async function listConnections(
  context: RequestContext,
  query: z.output<typeof listConnectionsQuerySchema>,
): Promise<OperationResult> {
  valueOf(await requireTenantPermission(context, permissions.use));
  const filters = parseFilters(query);
  const principalId = context.caller.principal.id;
  const page = await withTenantTransactionThrowing(context, async (transaction) =>
    orHttpError(
      await readListPage({
        query,
        sortable: ["connectedAt"],
        defaultSort: [{ field: "connectedAt", direction: "descending" }],
        timestampFields: ["connectedAt"],
        readRows: (request) =>
          listConnectionRows(transaction, { ...request, principalId, serverIds: filters["server"] ?? [] }),
        valueOf: connectionSortValueOf,
      }),
    ),
  );
  return {
    status: 200,
    document: createCollectionDocument({
      resources: page.rows.map(connectionResourceOf),
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
  };
}
