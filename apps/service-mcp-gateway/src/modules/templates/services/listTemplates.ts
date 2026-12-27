import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import { readInMemoryListPage } from "../../../services/readInMemoryListPage.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { templateResourceOf } from "./templateResourceOf.ts";
import type { listTemplatesQuerySchema } from "../schemas/listTemplatesQuerySchema.ts";

/**
 * `listTemplates`: a page of the catalog, ordered by vendor, name and id.
 * Needs `mcp-gateway.manage_servers` (`403` without it): templates are the
 * same for every tenant and hide nothing.
 *
 * @param context - The request, with the caller whose permission is checked and the loaded catalog.
 * @param query - The parsed query with the page size and the cursor after or before which the page starts.
 * @returns The `200` result with a page of template resources and its links, or the `403` or cursor error.
 */
export async function listTemplates(
  context: IRequestContext,
  query: z.output<typeof listTemplatesQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.manageServers);
  if (!permitted.isOk) return permitted;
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
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map((row) => templateResourceOf(row.template)),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
  });
}
