import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type IOperationResult,
  readListPage,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { virtualServerSortValueOf } from "./virtualServerSortValueOf.ts";
import { listVirtualServerRows } from "../repositories/listVirtualServerRows.ts";
import type { listVirtualServersQuerySchema } from "../schemas/listVirtualServersQuerySchema.ts";
import { canManageVirtualServers } from "./canManageVirtualServers.ts";
import { virtualServerResourcesOf } from "../../../services/virtualServerResourcesOf.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";

/**
 * `listVirtualServers`: a page of the tenant's virtual servers with their
 * tools, filtered by a search in name, slug and description; by default
 * oldest first. Without `mcp-gateway.manage_servers` it is `403`
 * (.docs/api.md rule 4).
 *
 * @param context - The request's context.
 * @param query - The validated list query: search, sort, cursor and page size; a blank search filters nothing.
 * @returns The `200` answer with the page and its cursors, or the `403` or other request error.
 */
export async function listVirtualServers(
  context: IRequestContext,
  query: z.output<typeof listVirtualServersQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const search = query["filter[search]"]?.trim();
  const manages = await canManageVirtualServers(context);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(permissionMissingError([PERMISSIONS.manageServers]));
  const listed = await withTenantTransaction(context, async (transaction) => {
    const page = await readListPage({
      query,
      sortable: ["createdAt", "name"],
      defaultSort: [{ field: "createdAt", direction: "ascending" }],
      timestampFields: ["createdAt"],
      readRows: async (request) =>
        listVirtualServerRows(transaction, { ...request, search: search === "" ? undefined : search }),
      valueOf: virtualServerSortValueOf,
    });
    if (!page.isOk) return page;
    return ok({ page: page.value, resources: await virtualServerResourcesOf(transaction, page.value.rows) });
  });
  if (!listed.isOk) return listed;
  const { page, resources } = listed.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources,
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
  });
}
