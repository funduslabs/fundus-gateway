import { err, type IResult, ok } from "@fundusstack/core";
import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { createCollectionDocument, type OperationResult, type RequestError } from "@fundusstack/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import { readInMemoryListPage } from "../../../shared/http/readInMemoryListPage.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findServer } from "../repositories/findServer.ts";
import { findServerTools } from "../repositories/findServerTools.ts";
import type { listRecommendedPermissionsQuerySchema } from "../schemas/listRecommendedPermissionsQuerySchema.ts";
import { recommendationsEtagOf } from "./recommendationsEtagOf.ts";
import { recommendationsOfServer } from "./recommendationsOfServer.ts";

/**
 * `listRecommendedPermissions`: the recommended permissions of the
 * server's template, resolved against its tools. Granting is
 * managing the server, so reading what to grant needs
 * `mcp_gateway/server#manage` (.docs/api.md rule 4); a server that is
 * missing, of another tenant or not manageable is `404`. A page of them
 * in the template's order; the `ETag` covers the server's version and all
 * resolved recommendations, on every page; applying them needs it as
 * `If-Match`.
 */
export async function listRecommendedPermissions(
  context: RequestContext,
  input: {
    readonly serverId: string;
    readonly query: z.output<typeof listRecommendedPermissionsQuerySchema>;
  },
): Promise<IResult<OperationResult, RequestError>> {
  const { serverId } = input;
  const manages = await holdsObjectPermission(context, objectPermissions.serverManage, serverId);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(notFoundError("The server"));
  const resolved = await withTenantTransaction(context, async (transaction) => {
    const server = await findServer(transaction, { serverId });
    if (server === undefined) return err(notFoundError("The server"));
    const resources = recommendationsOfServer(
      context.templates,
      server,
      await findServerTools(transaction, serverId),
    );
    return ok({ resources, etag: recommendationsEtagOf(server, resources) });
  });
  if (!resolved.isOk) return resolved;
  const { resources, etag } = resolved.value;
  const page = await readInMemoryListPage({
    query: input.query,
    rows: resources.map((resource, position) => ({ resource, position })),
    defaultSort: [{ field: "position", direction: "ascending" }],
    valueOf: (row, field) => (field === "position" ? String(row.position).padStart(6, "0") : row.resource.id),
  });
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map((row) => row.resource),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
    headers: { ETag: etag },
  });
}
