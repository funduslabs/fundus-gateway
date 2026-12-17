import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createCollectionDocument, type OperationResult, readListPage } from "@fundusstack/server";
import type { z } from "zod";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { virtualServerSortValueOf } from "../mappers/virtualServerSortValueOf.ts";
import { listVirtualServerRows } from "../repositories/listVirtualServerRows.ts";
import type { listVirtualServersQuerySchema } from "../schemas/listVirtualServersQuerySchema.ts";
import { canManageVirtualServers } from "./canManageVirtualServers.ts";
import { virtualServerResourcesOf } from "./virtualServerResourcesOf.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { orHttpError } from "../../../http/orHttpError.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

/**
 * `listVirtualServers`: a page of the tenant's virtual servers with their
 * tools, filtered by a search in name, slug and description; by default
 * oldest first. Without `mcp-gateway.manage_servers` it is `403`
 * (.docs/api.md rule 4).
 */
export async function listVirtualServers(
  context: RequestContext,
  query: z.output<typeof listVirtualServersQuerySchema>,
): Promise<OperationResult> {
  const search = query["filter[search]"]?.trim();
  if (!(await canManageVirtualServers(context)))
    throw fundusErrorOf(permissionMissingError([permissions.manageServers]));
  const { page, resources } = await withTenantTransactionThrowing(context, async (transaction) => {
    const listed = orHttpError(
      await readListPage({
        query,
        sortable: ["createdAt", "name"],
        defaultSort: [{ field: "createdAt", direction: "ascending" }],
        timestampFields: ["createdAt"],
        readRows: async (request) =>
          listVirtualServerRows(transaction, { ...request, search: search === "" ? undefined : search }),
        valueOf: virtualServerSortValueOf,
      }),
    );
    return { page: listed, resources: await virtualServerResourcesOf(transaction, listed.rows) };
  });
  return {
    status: 200,
    document: createCollectionDocument({
      resources,
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
  };
}
