import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type IOperationResult,
  readListPage,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { likePatternOf } from "../../../repositories/likePatternOf.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ICatalogSearch } from "../interfaces/ICatalogSearch.ts";
import { catalogSortValueOf } from "./catalogSortValueOf.ts";
import { findCatalogTools } from "../repositories/findCatalogTools.ts";
import { listCatalogVirtualServerRows } from "../repositories/listCatalogVirtualServerRows.ts";
import type { listCatalogVirtualServersQuerySchema } from "../schemas/listCatalogVirtualServersQuerySchema.ts";
import { catalogResourcesOf } from "./catalogResourcesOf.ts";
import { templateToolsMatching } from "./templateToolsMatching.ts";

/**
 * Reads a page of virtual servers and the catalog tools of each: all its
 * tools when the virtual server matches the search, else those that match.
 *
 * @param context - The request's context with the configuration.
 * @param query - The parsed query string with sort and page cursor.
 * @param search - The search, undefined without one.
 * @returns The page and each virtual server's row with its tools, or the error of an invalid query.
 */
async function readCatalogPage(
  context: IRequestContext,
  query: z.output<typeof listCatalogVirtualServersQuerySchema>,
  search: ICatalogSearch | undefined,
) {
  return withTenantTransaction(context, async (transaction) => {
    const read = await readListPage({
      query,
      sortable: ["name", "slug"],
      defaultSort: [{ field: "name", direction: "ascending" }],
      timestampFields: [],
      readRows: (request) => listCatalogVirtualServerRows(transaction, { ...request, search }),
      valueOf: catalogSortValueOf,
    });
    if (!read.isOk) return read;
    const { rows } = read.value;
    const tools = await findCatalogTools(transaction, {
      virtualServerIds: rows.map((row) => row.id),
      search,
      staleAfterMs: 2 * context.config.definitionChecks.interval,
    });
    return ok({
      page: read.value,
      entries: rows.map((row) => ({
        row,
        tools: tools.filter((tool) => tool.virtualServerId === row.id && (row.isMatching || tool.isMatching)),
      })),
    });
  });
}

/**
 * `listCatalogVirtualServers`: a page of the tenant's virtual servers that
 * offer at least one tool, each with the tools of approved servers, their
 * descriptions and whether the caller can use them now. Every
 * holder of `mcp-gateway.use` reads it; access is asked of SpiceDB for
 * the caller and never cached. A search matches the names and descriptions
 * of a virtual server, in which case all its tools are shown, or of its
 * tools, in which case only those are; `filter[isUsable]` keeps the tools
 * the caller can (or cannot) use. By default ordered by name.
 *
 * @param context - The request's context with the caller, tenant, configuration, templates and URL.
 * @param query - The parsed query string with search, `filter[isUsable]`, sort and page cursor.
 * @returns A `200` with the collection document and `Cache-Control: no-store`, or the error.
 */
export async function listCatalogVirtualServers(
  context: IRequestContext,
  query: z.output<typeof listCatalogVirtualServersQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const text = query["filter[search]"]?.trim();
  const search: ICatalogSearch | undefined =
    text === undefined || text === ""
      ? undefined
      : { pattern: likePatternOf(text), templateTools: templateToolsMatching(context.templates, text) };
  const listed = await readCatalogPage(context, query, search);
  if (!listed.isOk) return listed;
  const { page, entries } = listed.value;
  const usable = query["filter[isUsable]"];
  const resources = await catalogResourcesOf(
    context,
    entries,
    usable === undefined ? undefined : usable === "true",
  );
  if (!resources.isOk) return resources;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: resources.value,
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
    headers: { "Cache-Control": "no-store" },
  });
}
