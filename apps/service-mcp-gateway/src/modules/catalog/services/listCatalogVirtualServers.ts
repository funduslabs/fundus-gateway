import { type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type OperationResult,
  readListPage,
  type RequestError,
} from "@fundusstack/server";
import type { z } from "zod";
import { likePatternOf } from "../../../shared/database/likePatternOf.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import type { CatalogSearch } from "../interfaces/CatalogSearch.ts";
import { catalogSortValueOf } from "../mappers/catalogSortValueOf.ts";
import { findCatalogTools } from "../repositories/findCatalogTools.ts";
import { listCatalogVirtualServerRows } from "../repositories/listCatalogVirtualServerRows.ts";
import type { listCatalogVirtualServersQuerySchema } from "../schemas/listCatalogVirtualServersQuerySchema.ts";
import { catalogResourcesOf } from "./catalogResourcesOf.ts";
import { templateToolsMatching } from "./templateToolsMatching.ts";

/**
 * `listCatalogVirtualServers`: a page of the tenant's virtual servers that
 * offer at least one tool, each with the tools of approved servers, their
 * descriptions and whether the caller can use them now. Every
 * holder of `mcp-gateway.use` reads it; access is asked of SpiceDB for
 * the caller and never cached. A search matches the names and descriptions
 * of a virtual server, in which case all its tools are shown, or of its
 * tools, in which case only those are; `filter[usable]` keeps the tools
 * the caller can (or cannot) use. By default ordered by name.
 */
export async function listCatalogVirtualServers(
  context: RequestContext,
  query: z.output<typeof listCatalogVirtualServersQuerySchema>,
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireTenantPermission(context, permissions.use);
  if (!permitted.isOk) return permitted;
  const text = query["filter[search]"]?.trim();
  const search: CatalogSearch | undefined =
    text === undefined || text === ""
      ? undefined
      : { pattern: likePatternOf(text), templateTools: templateToolsMatching(context.templates, text) };
  const listed = await withTenantTransaction(context, async (transaction) => {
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
        tools: tools.filter((tool) => tool.virtualServerId === row.id && (row.matches || tool.matches)),
      })),
    });
  });
  if (!listed.isOk) return listed;
  const { page, entries } = listed.value;
  const usable = query["filter[usable]"];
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
