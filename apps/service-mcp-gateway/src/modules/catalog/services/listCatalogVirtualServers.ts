import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createCollectionDocument, type OperationResult, readListPage } from "@fundusstack/server";
import type { z } from "zod";
import { likePatternOf } from "../../../shared/database/likePatternOf.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import type { CatalogSearch } from "../interfaces/CatalogSearch.ts";
import { catalogSortValueOf } from "../mappers/catalogSortValueOf.ts";
import { findCatalogTools } from "../repositories/findCatalogTools.ts";
import { listCatalogVirtualServerRows } from "../repositories/listCatalogVirtualServerRows.ts";
import type { listCatalogVirtualServersQuerySchema } from "../schemas/listCatalogVirtualServersQuerySchema.ts";
import { catalogResourcesOf } from "./catalogResourcesOf.ts";
import { templateToolsMatching } from "./templateToolsMatching.ts";
import { orHttpError } from "../../../http/orHttpError.ts";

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
): Promise<OperationResult> {
  valueOf(await requireTenantPermission(context, permissions.use));
  const text = query["filter[search]"]?.trim();
  const search: CatalogSearch | undefined =
    text === undefined || text === ""
      ? undefined
      : { pattern: likePatternOf(text), templateTools: templateToolsMatching(context.templates, text) };
  const { page, entries } = await withTenantTransactionThrowing(context, async (transaction) => {
    const listed = orHttpError(
      await readListPage({
        query,
        sortable: ["name", "slug"],
        defaultSort: [{ field: "name", direction: "ascending" }],
        timestampFields: [],
        readRows: (request) => listCatalogVirtualServerRows(transaction, { ...request, search }),
        valueOf: catalogSortValueOf,
      }),
    );
    const tools = await findCatalogTools(transaction, {
      virtualServerIds: listed.rows.map((row) => row.id),
      search,
      staleAfterMs: 2 * context.config.definitionChecks.interval,
    });
    return {
      page: listed,
      entries: listed.rows.map((row) => ({
        row,
        tools: tools.filter((tool) => tool.virtualServerId === row.id && (row.matches || tool.matches)),
      })),
    };
  });
  const usable = query["filter[usable]"];
  const resources = await catalogResourcesOf(
    context,
    entries,
    usable === undefined ? undefined : usable === "true",
  );
  return {
    status: 200,
    document: createCollectionDocument({
      resources,
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
    headers: { "Cache-Control": "no-store" },
  };
}
