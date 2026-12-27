import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type IOperationResult,
  parseFilters,
  readListPage,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { connectionResourceOf } from "./connectionResourceOf.ts";
import { connectionSortValueOf } from "./connectionSortValueOf.ts";
import { listConnectionRows } from "../repositories/listConnectionRows.ts";
import type { listConnectionsQuerySchema } from "../schemas/listConnectionsQuerySchema.ts";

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
 *
 * @param context - The request context of the person listing.
 * @param query - The parsed query: page size, cursor, sort and the `server` filter.
 * @returns A `200` with the page of `connections` resources and the cursors of the pages around it.
 */
export async function listConnections(
  context: IRequestContext,
  query: z.output<typeof listConnectionsQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const filters = parseFilters(query);
  const principalId = context.caller.principal.id;
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["connectedAt"],
      defaultSort: [{ field: "connectedAt", direction: "descending" }],
      timestampFields: ["connectedAt"],
      readRows: (request) =>
        listConnectionRows(transaction, { ...request, principalId, serverIds: filters["server"] ?? [] }),
      valueOf: connectionSortValueOf,
    }),
  );
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map(connectionResourceOf),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
  });
}
