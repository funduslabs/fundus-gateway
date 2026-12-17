import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createCollectionDocument, type OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import { publicUrlOf } from "../../../shared/http/publicUrlOf.ts";
import { readInMemoryListPage } from "../../../shared/http/readInMemoryListPage.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { templateResourceOf } from "../mappers/templateResourceOf.ts";
import type { listTemplatesQuerySchema } from "../schemas/listTemplatesQuerySchema.ts";

/**
 * `listTemplates`: a page of the catalog, ordered by vendor, name and id.
 * Needs `mcp-gateway.manage_servers` (`403` without it): templates are the
 * same for every tenant and hide nothing.
 */
export async function listTemplates(
  context: RequestContext,
  query: z.output<typeof listTemplatesQuerySchema>,
): Promise<OperationResult> {
  valueOf(await requireTenantPermission(context, permissions.manageServers));
  // Ordered as people read names; the cursor pages by the position in that order.
  const templates = [...context.templates.values()]
    .toSorted(
      (left, right) =>
        left.vendor.localeCompare(right.vendor, "en") ||
        left.name.localeCompare(right.name, "en") ||
        left.id.localeCompare(right.id, "en"),
    )
    .map((template, position) => ({ template, position }));
  const page = await readInMemoryListPage({
    query,
    rows: templates,
    defaultSort: [{ field: "position", direction: "ascending" }],
    valueOf: (row, field) => (field === "position" ? String(row.position).padStart(6, "0") : row.template.id),
  });
  return {
    status: 200,
    document: createCollectionDocument({
      resources: page.rows.map((row) => templateResourceOf(row.template)),
      url: publicUrlOf(context.url),
      ...(page.nextCursor === undefined ? {} : { nextCursor: page.nextCursor }),
      ...(page.previousCursor === undefined ? {} : { previousCursor: page.previousCursor }),
    }),
  };
}
