import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { createCollectionDocument, type OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import { readInMemoryListPage } from "../../../shared/http/readInMemoryListPage.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findServer } from "../repositories/findServer.ts";
import { findServerTools } from "../repositories/findServerTools.ts";
import type { listRecommendedPermissionsQuerySchema } from "../schemas/listRecommendedPermissionsQuerySchema.ts";
import { recommendationsEtagOf } from "./recommendationsEtagOf.ts";
import { recommendationsOfServer } from "./recommendationsOfServer.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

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
): Promise<OperationResult> {
  const { serverId } = input;
  if (!valueOf(await holdsObjectPermission(context, objectPermissions.serverManage, serverId))) {
    throw fundusErrorOf(notFoundError("The server"));
  }
  const resolved = await withTenantTransactionThrowing(context, async (transaction) => {
    const server = await findServer(transaction, { serverId });
    if (server === undefined) return undefined;
    const resources = recommendationsOfServer(
      context.templates,
      server,
      await findServerTools(transaction, serverId),
    );
    return { resources, etag: recommendationsEtagOf(server, resources) };
  });
  if (resolved === undefined) throw fundusErrorOf(notFoundError("The server"));
  const page = await readInMemoryListPage({
    query: input.query,
    rows: resolved.resources.map((resource, position) => ({ resource, position })),
    defaultSort: [{ field: "position", direction: "ascending" }],
    valueOf: (row, field) => (field === "position" ? String(row.position).padStart(6, "0") : row.resource.id),
  });
  return {
    status: 200,
    document: createCollectionDocument({
      resources: page.rows.map((row) => row.resource),
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
    headers: { ETag: resolved.etag },
  };
}
